const crypto = require("crypto");

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function randomId() {
  return crypto.randomUUID();
}

module.exports = {
  sha256,
  randomId
};
