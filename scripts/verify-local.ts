// Strict verification: integration flags remain false; publication states are SQL fixtures.
process.env.QA_FIXTURE_PUBLICATION = "true";
await import("./local-test");
export {};
