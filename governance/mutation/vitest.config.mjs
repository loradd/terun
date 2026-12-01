// Vitest entry point for mutation testing: every workspace package is a project, so new
// packages are picked up without changing this file.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
  },
});
