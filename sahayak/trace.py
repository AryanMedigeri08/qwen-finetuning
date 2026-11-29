from contextlib import contextmanager
from time import perf_counter

from langgraph.config import get_stream_writer


@contextmanager
def stage(stage_name, key, *, parent=None, **details):
    """Emit lifecycle events to LangGraph's custom stream."""
    write = get_stream_writer()
    start = perf_counter()
    identity = {"stage": stage_name, "key": key, "parent": parent}
    write({"type": "stage_started", **identity, **details})
    output = {}
    try:
        yield output
    except Exception:
        write({"type": "stage_failed", **identity, "ms": elapsed(start)})
        raise
    else:
        write({"type": "stage_finished", **identity, "ms": elapsed(start), **output})


def elapsed(start):
    return round((perf_counter() - start) * 1000, 2)
