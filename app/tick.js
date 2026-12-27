// Runs as a worker: page timers slow down when the window is minimised, worker timers do not.
setInterval(() => postMessage(0), 250)
