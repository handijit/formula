import { library } from "@handijitcom/config/eslint";

// One entry that runs anywhere (Node, a page, a worker): no Node, DOM, React or Zod in lib/.
export default library({
  rootDir: import.meta.dirname,
  react: false,
  layers: {
    core: { files: ["lib/**"], environment: "shared", zod: "forbid" },
  },
});
