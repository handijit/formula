import { library } from "@handijitcom/config/vitest";

// Nothing here touches window or document: every test runs in node, at 100 % coverage. The
// logic-free barrel and the type-only files are measured by the surface tests.
export default library();
