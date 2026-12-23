"""Runs a player's file in its own process, or in a locked Docker container."""

from .runner import SandboxError, SandboxedBot

__all__ = ["SandboxError", "SandboxedBot"]
