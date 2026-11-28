from gymnasium.envs.registration import register
from .environment import LedgerEnv

register(id="LedgerGym-Refund-v0", entry_point="ledgergym.environment:LedgerEnv")
__all__ = ["LedgerEnv"]
