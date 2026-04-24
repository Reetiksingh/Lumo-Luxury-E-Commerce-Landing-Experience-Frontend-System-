const createOrderWorker = require("./order.worker");
const createEmailWorker = require("./email.worker");
const createEventWorker = require("./event.worker");

function startWorkers() {
  const workers = [
    createOrderWorker(),
    createEmailWorker(),
    createEventWorker()
  ];

  return workers;
}

module.exports = {
  startWorkers
};
