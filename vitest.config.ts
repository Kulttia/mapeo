import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // .claude/worktrees guarda copias de trabajo de otras sesiones: sus pruebas no son de esta rama.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
