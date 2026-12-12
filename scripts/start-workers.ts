import cluster from "node:cluster"
import { availableParallelism } from "node:os"
import { fileURLToPath } from "node:url"

cluster.setupPrimary({
  exec: fileURLToPath(import.meta.resolve("next/dist/bin/next")),
  args: ["start", ...process.argv.slice(2)],
})

const workers = Array.from(
  { length: Math.min(4, availableParallelism()) },
  () => cluster.fork()
)

function stop() {
  for (const worker of workers) {
    if (!worker.isDead()) worker.kill()
  }
}

process.once("SIGINT", stop)
process.once("SIGTERM", stop)
cluster.once("exit", (_worker, code) => {
  process.exitCode = code
  stop()
})
