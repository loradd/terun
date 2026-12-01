# Step definitions

Step definition modules (`*.steps.ts` or `*.steps.mjs`) bind the generated scenario steps to the application
through its inbound ports, with in-memory adapters (`@app`), or through the HTTP API (`@api`).
Step text is the contract: match the spec wording exactly; never edit generated features.
