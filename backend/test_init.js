try {
  console.log("Testing billingController...");
  require('./controllers/billingController');
  console.log("Success!");
} catch (e) {
  console.error("Failed to load billingController:", e);
  console.error(e.stack);
}
