# Lumo Candles Backend System Design Guide

This document is written as a learning resource for backend interviews.

The goal is not only to describe what this project does, but to explain why the system is designed this way, what tradeoffs it makes, and how to talk about those decisions clearly in an interview.

---

## 1. Project Overview

### What this system is

Lumo Candles is a backend-first e-commerce system for a candle store. It supports:

- user registration and login
- JWT-based authentication
- admin product management
- product listing, filtering, search, and pagination
- cart management
- order placement
- inventory protection
- Redis caching
- BullMQ background jobs
- Docker-based local infrastructure

This is not meant to be a beginner CRUD app. It is designed to show the kind of backend thinking expected in production systems:

- clear separation of concerns
- protection against duplicate requests
- concurrency-safe stock updates
- read optimization with caching
- asynchronous processing with queues
- operational concerns like logging, rate limiting, and containerization

### Why it is backend-focused

The project intentionally emphasizes backend system design instead of UI. The hardest problems in e-commerce usually happen behind the interface:

- making sure users are authenticated correctly
- preventing duplicate orders
- preventing overselling
- serving product data quickly at scale
- reducing load on the database
- handling slow side effects without making the API slow

That is why this project uses Node.js, Express, MongoDB, Redis, BullMQ, and Docker together.

### High-level architecture

```text
Client
  ->
Express Routes
  ->
Middlewares
  ->
Controllers
  ->
Services
  ->
Repositories
  ->
MongoDB / Redis / BullMQ
```

Core idea:

- controllers manage HTTP
- services contain business rules
- repositories isolate database operations
- Redis accelerates hot reads and supports locking
- BullMQ handles slow background work
- MongoDB stores durable business data

---

## 2. System Design Explanation

### Request flow through the system

Here is the typical request path:

1. A client sends an HTTP request.
2. Express matches the request to a route.
3. Middleware runs first.
4. The controller receives the request.
5. The controller calls a service.
6. The service applies business logic.
7. The service uses repositories to read or write data.
8. Repositories talk to MongoDB.
9. Services may also use Redis or BullMQ.
10. The controller sends the final response.

### Example: product list request

```text
GET /api/products
  ->
product.routes.js
  ->
validation middleware
  ->
product.controller.list()
  ->
product.service.listProducts()
  ->
cache.service.rememberProductQuery()
  ->
product.repository.searchPublic()
  ->
MongoDB
```

### Example: order placement request

```text
POST /api/orders
  ->
auth middleware
  ->
idempotency middleware
  ->
order.controller.create()
  ->
order.service.placeOrder()
  ->
Redis lock
  ->
MongoDB transaction
  ->
order created + stock reduced + cart cleared
  ->
BullMQ job queued
  ->
response returned
```

### Role of controllers, services, and repositories

#### Controllers

Controllers are responsible for:

- receiving validated requests
- calling the correct service
- returning HTTP status codes and JSON responses

Controllers should not contain heavy business logic.

Why?

Because if controllers become too smart, they become hard to test, hard to reuse, and tightly coupled to HTTP.

#### Services

Services are the heart of the system.

They are responsible for:

- applying business rules
- coordinating multiple repositories
- deciding when to use transactions
- deciding when to use cache
- deciding when to enqueue jobs

Example:

`order.service.js` is where the system decides:

- whether the request is a duplicate
- whether stock is available
- whether the order should be created
- when to clear the cart
- when to enqueue background processing

#### Repositories

Repositories isolate direct database access.

They are responsible for:

- queries
- updates
- pagination helpers
- index-friendly query patterns

Why this layer matters:

If database logic is scattered inside controllers and services, the code becomes hard to maintain. A repository layer gives one place to optimize queries later.

### How modules interact

The dependencies should generally flow like this:

```text
routes -> controllers -> services -> repositories -> models
                                   -> cache
                                   -> queues
```

This is important in interviews because it shows:

- clean layering
- lower coupling
- easier testing
- easier scaling of codebase complexity

---

## 3. Caching

### What is caching

Caching means storing the result of expensive or frequently repeated operations in a faster storage layer so the system does not need to recompute or re-fetch the same data every time.

In this project:

- MongoDB is the durable source of truth
- Redis is the fast temporary storage layer

### Why Redis is used

Redis is a good cache because it is:

- in-memory, so it is much faster than disk-based database reads
- simple for key-value lookups
- easy to expire data with TTL
- shared across API instances
- also useful for locking and coordination

### Where caching is applied in this project

Caching is applied to:

- product listing
- product search results

This is implemented in:

- [src/services/cache.service.js](/Users/retix/Desktop/candle/src/services/cache.service.js)
- [src/services/product.service.js](/Users/retix/Desktop/candle/src/services/product.service.js)

Why these are the best places to cache:

- product listings are read much more often than they are written
- many users request the same catalog pages
- search queries are expensive because they can involve text search, filters, sorting, and pagination

### How caching works here

The flow is:

1. Product service receives a list or search request.
2. A cache key is built from the query filters and pagination.
3. Redis is checked first.
4. If cached data exists, it is returned immediately.
5. If not, MongoDB is queried.
6. The result is stored in Redis with a TTL.

This pattern is often called:

- cache-aside

The application reads from cache first, and if the cache misses, it loads data from the database and writes it into cache.

### Why cache helps under load

Imagine 10,000 users opening the homepage at the same time and requesting:

- first page of products
- same category
- same sort order

Without cache:

- the database gets hit 10,000 times

With cache:

- the first request hits the database
- the next 9,999 requests can hit Redis

That is a huge reduction in database load.

### Cache invalidation strategy

Cache invalidation means removing or bypassing cached data when the source of truth changes.

This project uses a versioned namespace strategy instead of deleting many keys manually.

How it works:

1. Product list/search cache keys are stored under a version number.
2. When a product is created, updated, or deleted, the version is incremented.
3. New requests use the new version.
4. Old keys automatically become unused and expire naturally.

Why this is useful:

- no expensive key scan
- no need to track every list/search variation
- immediate logical invalidation

### What is cache invalidation

Interview answer:

Cache invalidation is the process of ensuring cached data does not remain incorrect after the underlying data changes.

If product price, stock, or visibility changes in MongoDB, the cache must stop serving the old result.

### What happens if cache becomes stale

Stale cache means the cache returns old data.

Possible consequences:

- users see outdated product price
- users see a product that was just deactivated
- users see outdated stock in a list view

Important interview point:

In this project, checkout safety does not depend on cache.

Even if a product list briefly shows stale stock information:

- the real stock check happens during order placement
- stock is validated using MongoDB conditional updates inside a transaction

So stale cache may affect display, but it does not allow overselling.

### Interview questions and answers

#### What is cache invalidation?

Cache invalidation is the process of making sure cached data is no longer used after the real data changes.

#### What happens if cache becomes stale?

Users may see old information, but a well-designed system should not rely on cache for correctness in critical paths like payments or inventory updates.

#### Why not cache everything?

Because some data changes too often, some data is too user-specific, and some operations are correctness-sensitive. Over-caching can also create consistency problems.

---

## 4. Queue System

### What is a queue system

A queue system allows work to be stored and processed asynchronously instead of forcing the main HTTP request to do everything immediately.

In simple terms:

- the API accepts the request
- stores the important data
- pushes a job into a queue
- a worker processes the job later

### Why BullMQ is used

BullMQ is used because it integrates well with Redis and supports:

- durable job queues
- retries
- backoff
- job IDs
- background workers
- concurrency control

In this project it handles:

- order processing
- mock confirmation emails
- async event logging

Relevant files:

- [src/jobs/queues.js](/Users/retix/Desktop/candle/src/jobs/queues.js)
- [src/jobs/order.worker.js](/Users/retix/Desktop/candle/src/jobs/order.worker.js)
- [src/jobs/email.worker.js](/Users/retix/Desktop/candle/src/jobs/email.worker.js)
- [src/jobs/event.worker.js](/Users/retix/Desktop/candle/src/jobs/event.worker.js)

### How background jobs work here

When an order is created:

1. the API commits the order transaction
2. the order service enqueues an `order.process` job
3. the worker picks up the job
4. the worker updates order state
5. the worker enqueues confirmation email and event log jobs

This means the request does not wait on:

- email delivery
- async event logging
- other slow side effects

### Why queues improve scalability

Queues help in several ways:

- they shorten request time
- they absorb traffic spikes
- they isolate slow work from API latency
- they allow workers to scale independently

Example:

If 5,000 orders arrive in a short burst:

- the API only needs to write the order and enqueue jobs
- workers can process the jobs in the background at controlled concurrency

This is much better than forcing every request to synchronously send emails and perform all post-order steps.

### What happens if the queue fails

Interview answer:

If the queue fails:

- jobs may be delayed
- side effects may not happen immediately
- but the main system should still preserve core business data

In this project:

- the order is already stored before background jobs run
- if processing fails later, the worker marks the order as `FAILED`
- BullMQ retries jobs automatically

That is a very important design principle:

The durable business state should be committed before non-critical asynchronous work begins.

### Interview questions and answers

#### Why use queues?

To decouple slow or non-critical work from the request-response cycle, reduce latency, improve resilience, and handle traffic spikes more smoothly.

#### What happens if queue processing is slow?

The API can still respond quickly because the work is deferred. The queue length grows, and workers gradually process jobs.

#### What happens if queue processing fails?

Jobs should retry. If retries fail, the system should log the failure, mark state appropriately, and allow operational recovery.

---

## 5. Race Conditions and Concurrency

### What is a race condition

A race condition happens when two or more operations happen at nearly the same time and the final result depends on timing instead of correct synchronization.

### How race conditions happen in e-commerce

Classic example:

- product has stock = 1
- User A tries to buy it
- User B tries to buy it at the same time
- both requests read stock before either writes
- both think stock is available
- system creates two orders

That is overselling.

### How this project prevents race conditions

This system uses multiple layers of protection:

#### 1. MongoDB transaction

Order creation, stock decrement, and cart clearing happen inside a MongoDB transaction.

That means:

- either all changes commit
- or none of them commit

This prevents partial failure states.

#### 2. Atomic conditional stock updates

Stock is decremented using a query like:

- update product only if `stock >= requestedQuantity`

This is critical.

It means the database itself enforces the stock condition.

Even if two requests happen at the same time:

- only one update can succeed when stock is low

#### 3. Redis lock for duplicate client submissions

The Redis lock is not the main oversell prevention mechanism.

Its main purpose is:

- collapse duplicate retries from the same idempotency key
- prevent the same client from processing the same order twice simultaneously

### Interview answer

If asked “How do you prevent overselling?” the strongest answer is:

Use the database as the final concurrency authority. In this project, stock is reduced with conditional writes inside a MongoDB transaction, so concurrent checkouts cannot both decrement below zero.

---

## 6. Idempotency

### What is idempotency

Idempotency means:

Performing the same operation multiple times should produce the same result as performing it once.

### Why it is critical in order systems

Users double click.
Browsers retry.
Mobile networks retry.
Load balancers retry.

Without idempotency, one checkout action can create:

- duplicate orders
- duplicate charges
- duplicate stock decrements

### How it is implemented here

Relevant pieces:

- [src/middlewares/idempotency.middleware.js](/Users/retix/Desktop/candle/src/middlewares/idempotency.middleware.js)
- [src/services/order.service.js](/Users/retix/Desktop/candle/src/services/order.service.js)
- [src/models/IdempotencyKey.js](/Users/retix/Desktop/candle/src/models/IdempotencyKey.js)

Flow:

1. Client sends `Idempotency-Key` header.
2. Server hashes the key.
3. Redis lock prevents the same key from being processed concurrently.
4. The order service checks whether the key already exists in MongoDB.
5. If yes and the payload matches, the server returns the previous result.
6. If yes but payload differs, the server rejects the request.
7. If no, the server processes the order and stores the successful mapping.

### Why this is a strong design

Redis lock handles:

- duplicate in-flight requests

MongoDB idempotency record handles:

- duplicate retries later in time

Together they protect both:

- concurrency
- replay

### Interview answer

If asked “Why is idempotency important?” say:

Because network retries and user behavior can cause the same write request to arrive multiple times. For order creation, that can create duplicate orders and duplicate charges. Idempotency ensures only one logical order is created for one logical checkout attempt.

---

## 7. Rate Limiting

### Why APIs need protection

Rate limiting protects APIs from:

- brute-force login attempts
- abusive bots
- accidental traffic spikes
- one client overwhelming shared resources

### How rate limiting works

A rate limiter usually tracks:

- who is making requests
- how many requests they made
- over what time window

If the client exceeds the limit:

- the server rejects further requests for that window

In this project:

- general API limit exists
- auth routes have stricter limits
- order creation also has a limit

Relevant file:

- [src/middlewares/rate-limit.middleware.js](/Users/retix/Desktop/candle/src/middlewares/rate-limit.middleware.js)

### Interview angle

Rate limiting is not just about security. It is also about fairness and system stability.

---

## 8. Database Design

### MongoDB schema design

This project models:

- `User`
- `RefreshToken`
- `Product`
- `Cart`
- `Order`
- `IdempotencyKey`

Why these matter:

- `User` stores identity and role
- `RefreshToken` supports secure refresh token rotation
- `Product` stores the catalog
- `Cart` stores user intent before purchase
- `Order` stores durable purchase history
- `IdempotencyKey` prevents duplicate order creation

### Why snapshots are stored in orders

Orders store product snapshots like:

- title at time of purchase
- slug at time of purchase
- unit price at time of purchase

Why?

Because product data can change later.

If a candle title or price changes next week, an order from last month should still reflect what the user actually bought.

### Indexing

Indexes are critical for interview conversations.

This project uses indexes for:

- user email lookup
- refresh token lookup and expiry
- product slug lookup
- product browse filters
- text search
- order listing by user and status
- idempotency key lookup

Examples:

- product text index helps search
- product compound index helps filter/sort
- order index on `user + createdAt` helps order history page
- unique index on `user + keyHash` ensures idempotency key uniqueness

### Query optimization

Optimization techniques used here:

- pagination to avoid returning huge result sets
- indexes on hot filters
- lean reads for public listing paths
- cache in front of read-heavy queries
- repository layer to keep query logic centralized

### Interview answer

If asked “How do you optimize MongoDB queries?” say:

- add indexes for hot access patterns
- avoid full collection scans
- paginate large result sets
- return only what you need
- cache hot reads
- structure queries to match indexes

---

## 9. Load Handling

### What happens when 10,000 users hit the system

At high traffic, different parts of the system experience different pressure:

- product listing becomes read-heavy
- auth endpoints see bursts
- cart updates create many writes
- order placement creates the highest consistency risk
- background side effects can pile up

### How this project handles that load

#### Caching reduces read pressure

Redis absorbs repeated product listing and search traffic.

This helps because:

- MongoDB handles fewer repeated identical queries
- response times stay lower
- the database can spend more resources on writes and uncached reads

#### Queues reduce request pressure

BullMQ offloads:

- order post-processing
- confirmation emails
- event logging

This helps because:

- the API responds faster
- workers can scale separately
- traffic spikes are buffered instead of immediately overwhelming downstream systems

#### Database optimization helps write paths

MongoDB handles the source of truth for:

- users
- carts
- products
- orders

The project improves its effectiveness with:

- transactions
- atomic stock checks
- indexes
- limited query size

### Scaling strategies you can discuss in interviews

If traffic grows further, you could:

- run multiple API instances behind a load balancer
- run multiple worker instances
- use Redis as a shared cache for all API pods
- use MongoDB replica sets and eventually sharding
- move static assets to CDN
- separate read and write paths more aggressively
- add monitoring, tracing, and autoscaling

### Important interview insight

Not every bottleneck is solved the same way:

- read bottlenecks often need caching
- write bottlenecks often need careful data design and partitioning
- slow side effects often need queues

---

## 10. Docker

### Why Docker is used

Docker makes the system reproducible.

Instead of saying:

- “Install MongoDB yourself”
- “Install Redis yourself”
- “Make sure versions match”

we define the environment once and run the same setup everywhere.

### How containerization helps

Benefits:

- consistent developer environment
- easier onboarding
- reproducible infrastructure
- closer to deployment reality
- easier local testing of multi-service systems

### What containers exist in this project

From `docker-compose.yml`:

- `api`
- `worker`
- `mongo`
- `mongo-init`
- `redis`

### Why Mongo replica set is used locally

MongoDB transactions require a replica set.

That is why the compose file initializes `rs0`.

This is an important interview-quality detail because it shows awareness that transactions are not just “turned on” automatically in all Mongo setups.

---

## 11. Common Interview Questions

### How would you scale this system?

A strong answer:

I would scale it in layers. First, horizontally scale stateless API servers behind a load balancer. Second, scale Redis and worker processes independently because cache and queue traffic grow differently from HTTP traffic. Third, improve database capacity using indexes, replica sets, and eventually sharding if the dataset and write volume justify it. I would also move static content to a CDN and add monitoring so scaling decisions are data-driven.

### What are the bottlenecks?

Likely bottlenecks:

- MongoDB under heavy uncached read traffic
- inventory-sensitive order writes
- Redis if both caching and queue traffic grow heavily
- background worker throughput if post-order jobs pile up
- authentication endpoints during attack or login spikes

Important interview nuance:

Bottlenecks change over time. Early systems are usually database-bound. Later, specific hot paths become bottlenecks.

### How would you handle failures?

A strong answer:

- use centralized logging to observe errors
- fail fast on invalid input
- keep durable writes ahead of side effects
- use retries for jobs
- mark failed async workflows explicitly
- design idempotent write paths
- use health checks and container restarts

Examples in this project:

- queue jobs retry automatically
- failed order processing marks the order as `FAILED`
- duplicate order attempts are controlled with idempotency

### How would you improve performance?

Possible answers:

- tune Redis TTLs for high-traffic queries
- add more targeted indexes based on production query patterns
- reduce payload size and return only necessary fields
- add circuit breakers and timeouts for external services
- optimize worker concurrency
- split read and write concerns more clearly
- introduce CDN and API gateway caching where appropriate

### How do you prevent duplicate orders?

Use:

- idempotency keys
- Redis in-flight lock
- durable idempotency record in database

### How do you prevent overselling?

Use:

- conditional stock updates in the database
- transactions
- never trust cached stock for checkout correctness

### Why not process everything synchronously?

Because synchronous processing increases latency and reduces resilience. Slow email or event logging should not block order creation.

### Why use Redis for both caching and locking?

Because Redis is fast, shared across instances, and supports TTL-based coordination well. It is useful for both quick reads and short-lived distributed locks.

---

## 12. How to Explain This Project in an Interview

A concise way to present it:

“I built a backend-first e-commerce system with Node, Express, MongoDB, Redis, and BullMQ. I separated the code into controllers, services, and repositories so the HTTP layer stayed thin and business logic stayed testable. I used Redis caching for hot product listing and search traffic, BullMQ for asynchronous order processing and email, MongoDB transactions plus conditional stock decrements to prevent overselling, and idempotency keys plus Redis locks to prevent duplicate orders. The system is containerized with Docker and designed to be discussable in terms of scaling, consistency, and failure handling.”

That is a strong interview summary because it covers:

- architecture
- scalability
- consistency
- performance
- operational maturity

---

## 13. Final Takeaways

The most important backend ideas in this project are:

- separate request handling from business logic
- cache hot reads, not correctness-critical writes
- use queues to remove slow side effects from request latency
- use transactions and conditional updates for inventory correctness
- use idempotency for safe retries
- rate limit sensitive endpoints
- index based on real query patterns
- containerize the system so it is reproducible

If you can explain those ideas clearly, you are already speaking the language interviewers expect in backend and system design interviews.
