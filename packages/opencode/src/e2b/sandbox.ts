import { Sandbox } from "e2b"
import { Log } from "../util/log"

const log = Log.create({ service: "e2b.sandbox" })

interface SandboxInfo {
  sandbox: Sandbox
  previewUrl: string
  createdAt: number
  projectDir: string
}

const sandboxes = new Map<string, SandboxInfo>()

const SANDBOX_TEMPLATE = "base"
const SANDBOX_TIMEOUT = 60 * 60 * 1000

export namespace E2BSandbox {
  export async function create(sessionID: string): Promise<{
    sandboxID: string
    previewUrl: string
  }> {
    const existing = sandboxes.get(sessionID)
    if (existing) {
      return {
        sandboxID: existing.sandbox.sandboxId,
        previewUrl: existing.previewUrl,
      }
    }

    log.info("creating sandbox", { sessionID })
    const sandbox = await Sandbox.create(SANDBOX_TEMPLATE, {
      timeoutMs: SANDBOX_TIMEOUT,
      envs: {
        NODE_ENV: "development",
      },
    })

    const projectDir = "/home/user/project"
    await sandbox.commands.run(`mkdir -p ${projectDir}`)

    const host = sandbox.getHost(5173)
    const previewUrl = `https://${host}`

    const info: SandboxInfo = {
      sandbox,
      previewUrl,
      createdAt: Date.now(),
      projectDir,
    }
    sandboxes.set(sessionID, info)

    log.info("sandbox created", {
      sessionID,
      sandboxID: sandbox.sandboxId,
      previewUrl,
    })

    return {
      sandboxID: sandbox.sandboxId,
      previewUrl,
    }
  }

  export function get(sessionID: string): SandboxInfo | undefined {
    return sandboxes.get(sessionID)
  }

  export function isActive(sessionID: string): boolean {
    return sandboxes.has(sessionID)
  }

  export async function writeFile(
    sessionID: string,
    filePath: string,
    content: string,
  ): Promise<void> {
    const info = sandboxes.get(sessionID)
    if (!info) throw new Error("No active sandbox for this session")
    const fullPath = filePath.startsWith("/")
      ? filePath
      : `${info.projectDir}/${filePath}`
    await info.sandbox.files.write(fullPath, content)
  }

  export async function readFile(
    sessionID: string,
    filePath: string,
  ): Promise<string> {
    const info = sandboxes.get(sessionID)
    if (!info) throw new Error("No active sandbox for this session")
    const fullPath = filePath.startsWith("/")
      ? filePath
      : `${info.projectDir}/${filePath}`
    return await info.sandbox.files.read(fullPath)
  }

  export async function runCommand(
    sessionID: string,
    command: string,
    cwd?: string,
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const info = sandboxes.get(sessionID)
    if (!info) throw new Error("No active sandbox for this session")
    const result = await info.sandbox.commands.run(command, {
      cwd: cwd || info.projectDir,
      timeoutMs: 600_000,
    })
    return {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: result.exitCode,
    }
  }

  export async function listFiles(
    sessionID: string,
    dirPath?: string,
  ): Promise<string[]> {
    const info = sandboxes.get(sessionID)
    if (!info) throw new Error("No active sandbox for this session")
    const fullPath = dirPath
      ? dirPath.startsWith("/")
        ? dirPath
        : `${info.projectDir}/${dirPath}`
      : info.projectDir
    const entries = await info.sandbox.files.list(fullPath)
    return entries.map((e) => e.name)
  }

  export async function destroy(sessionID: string): Promise<void> {
    const info = sandboxes.get(sessionID)
    if (!info) return
    log.info("destroying sandbox", { sessionID })
    try {
      await info.sandbox.kill()
    } catch (e) {
      log.error("failed to kill sandbox", { error: e })
    }
    sandboxes.delete(sessionID)
  }

  export function getPreviewUrl(sessionID: string): string | undefined {
    return sandboxes.get(sessionID)?.previewUrl
  }

  export function getProjectDir(sessionID: string): string {
    return sandboxes.get(sessionID)?.projectDir ?? "/home/user/project"
  }

  export async function destroyAll(): Promise<void> {
    for (const [sessionID] of sandboxes) {
      await destroy(sessionID)
    }
  }
}
