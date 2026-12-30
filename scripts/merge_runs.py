import argparse
import json
import pathlib
import shutil

import run_tests


def merge_runs(existing_runs, incoming_runs, existing_regressions, max_runs=run_tests.MAX_RUNS):
    known_ids = {run["id"] for run in existing_runs}
    fresh = [run for run in incoming_runs if run["id"] not in known_ids]
    fresh.sort(key=lambda run: run["startedAt"])

    history = list(existing_runs)
    regressions = list(existing_regressions)
    for run in fresh:
        regressions = run_tests.update_regressions(regressions, history, run)
        history.insert(0, run)

    history.sort(key=lambda run: run["startedAt"], reverse=True)
    kept = history[:max_runs]
    dropped = history[max_runs:]
    return kept, dropped, regressions, len(fresh)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="+")
    arguments = parser.parse_args()

    incoming = [json.loads(pathlib.Path(path).read_text(encoding="utf-8")) for path in arguments.files]
    existing_runs = run_tests.read_json("runs.json")
    existing_regressions = run_tests.read_json("regressions.json")
    kept, dropped, regressions, added_count = merge_runs(existing_runs, incoming, existing_regressions)

    for old in dropped:
        shutil.rmtree(run_tests.RESULTS / old["id"], ignore_errors=True)
    run_tests.write_json("runs.json", kept)
    run_tests.write_json("regressions.json", regressions)
    print(f"Merged {added_count} new run(s); {len(kept)} total retained.")


if __name__ == "__main__":
    main()
