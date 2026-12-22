import { config } from "zod";

// The security policy of the page forbids generating code. This has to run before any schema is
// created, so it is the first import of the page.
config({ jitless: true });
