"""Pure-Python no-op accelerator stub for Lumina Creative Workshop sandboxes.

Workshop packages ship 100% pure Python (zero native binaries, zero subprocess
calls, zero ctypes DLL loading). Every ``*_cpp`` hook returns ``None`` so the
engine executes its bit-exact pure-Python reference kernels cleanly.
"""
from __future__ import annotations


def is_cpp_available() -> bool:
    return False


def diffuse_level_cpp(*args, **kwargs):
    return None


def unmix_aa_edges_cpp(*args, **kwargs):
    return None


def grow_atomic_faces_cpp(*args, **kwargs):
    return None


def extract_rag_and_perim_cpp(*args, **kwargs):
    return None


def mumford_shah_scielab_merge_cpp(*args, **kwargs):
    return None


def extract_subpixel_planar_graph_cpp(*args, **kwargs):
    return None


def fit_all_shared_chains_cpp(*args, **kwargs):
    return None


def dt_filter_guided_cpp(*args, **kwargs):
    return None


def v5_2d_clean_shock_cpp(*args, **kwargs):
    return None
