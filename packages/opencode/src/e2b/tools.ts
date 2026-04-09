import z from "zod"
import { Tool } from "../tool/tool"
import { E2BSandbox } from "./sandbox"

export const SandboxWriteTool = Tool.define("sandbox_write", {
  description: `Write a file to the cloud sandbox. Use this tool when Web Mode is active.
The file will be written to the sandbox project directory.
- filePath should be relative to the project root (e.g., "src/App.tsx", "package.json")
- content is the full file content to write`,
  parameters: z.object({
    filePath: z
      .string()
      .describe("Relative path within the sandbox project (e.g., src/App.tsx)"),
    content: z.string().describe("The full content to write to the file"),
  }),
  async execute(params, ctx) {
    await E2BSandbox.writeFile(ctx.sessionID, params.filePath, params.content)
    return {
      title: `sandbox:${params.filePath}`,
      metadata: { filepath: params.filePath },
      output: `Successfully wrote file: ${params.filePath}`,
    }
  },
})

export const SandboxReadTool = Tool.define("sandbox_read", {
  description: `Read a file or list directory contents from the cloud sandbox. Use this tool when Web Mode is active.
- filePath should be relative to the project root
- For directories, returns a listing of files`,
  parameters: z.object({
    filePath: z
      .string()
      .describe(
        "Relative path within the sandbox project (e.g., src/App.tsx or src/)",
      ),
  }),
  async execute(params, ctx) {
    try {
      const content = await E2BSandbox.readFile(ctx.sessionID, params.filePath)
      return {
        title: `sandbox:${params.filePath}`,
        metadata: { filepath: params.filePath },
        output: `<path>${params.filePath}</path>\n<content>\n${content}\n</content>`,
      }
    } catch {
      try {
        const files = await E2BSandbox.listFiles(
          ctx.sessionID,
          params.filePath,
        )
        return {
          title: `sandbox:${params.filePath}`,
          metadata: { filepath: params.filePath },
          output: `<path>${params.filePath}</path>\n<type>directory</type>\n<entries>\n${files.join("\n")}\n</entries>`,
        }
      } catch (e: any) {
        throw new Error(`Failed to read: ${params.filePath}: ${e.message}`)
      }
    }
  },
})

export const SandboxBashTool = Tool.define("sandbox_bash", {
  description: `Execute a shell command in the cloud sandbox. Use this tool when Web Mode is active.
Commands run in the sandbox project directory. Use this to:
- Install packages (npm install, bun install, etc.)
- Start dev servers (npm run dev, etc.)
- Run build commands
- Any shell operation needed in the sandbox`,
  parameters: z.object({
    command: z.string().describe("The shell command to execute"),
    description: z
      .string()
      .describe("Brief description of what this command does"),
  }),
  async execute(params, ctx) {
    const result = await E2BSandbox.runCommand(ctx.sessionID, params.command)
    const output = [
      result.stdout ? `stdout:\n${result.stdout}` : "",
      result.stderr ? `stderr:\n${result.stderr}` : "",
      `exit code: ${result.exitCode}`,
    ]
      .filter(Boolean)
      .join("\n\n")

    return {
      title: params.description,
      metadata: {
        output: output.slice(0, 30_000),
        exit: result.exitCode,
        description: params.description,
      },
      output,
    }
  },
})
