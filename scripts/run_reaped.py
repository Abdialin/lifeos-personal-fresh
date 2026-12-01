#!/usr/bin/env python3
"""Run a command with Linux orphan reaping in container environments.

Some containers use a PID 1 that never waits for orphaned Chromium helpers.
Act as a child subreaper for only this command's descendants, and wait for
those helpers after the command exits. No process is signalled or deleted.
"""
import ctypes
import os
import subprocess
import sys
import time


def main():
    command = sys.argv[1:]
    if command[:1] == ["--"]:
        command = command[1:]
    if not command:
        print("Usage: run_reaped.py [--] command [args...]", file=sys.stderr)
        return 2
    if sys.platform != "linux":
        return subprocess.call(command)
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(36, 1, 0, 0, 0) != 0:  # PR_SET_CHILD_SUBREAPER
        print("Unable to enable the child subreaper: " + os.strerror(ctypes.get_errno()), file=sys.stderr)
        return 1
    try:
        process = subprocess.Popen(command)
    except OSError as error:
        print("Unable to start command: " + str(error), file=sys.stderr)
        return 1
    result = process.wait()
    deadline = time.monotonic() + 10
    while True:
        try:
            child, _ = os.waitpid(-1, os.WNOHANG)
        except ChildProcessError:
            break
        if child:
            continue
        if time.monotonic() >= deadline:
            print("Some command descendants are still running; they were not signalled.", file=sys.stderr)
            return result or 1
        time.sleep(0.05)
    return result if result >= 0 else 128 - result


if __name__ == "__main__":
    raise SystemExit(main())
