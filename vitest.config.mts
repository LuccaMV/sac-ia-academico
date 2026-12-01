import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname),
      // "server-only" bloqueia o import fora do servidor do Next; nos testes ele vira um módulo vazio.
      "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: [
        "lib/server/guardrails/**",
        "lib/server/universidade-ficticia/**",
        "lib/server/sessao.ts",
        "lib/server/documentos.ts",
        "lib/server/knowledge-base.ts",
        "lib/server/prompt.ts",
        "lib/chat-format.ts",
        "lib/chat-request.ts",
        "lib/academic-context.ts",
      ],
      reporter: ["text", "json-summary"],
    },
  },
});
