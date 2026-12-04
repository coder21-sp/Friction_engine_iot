"""Strict offline adapter for the verified HFME scoring formula.
Missing measured workflow inputs prevent HFS and combined risk evaluation."""
import math

def hfs(metrics,expected_time):
    keys=('avgTime','retries','idleTime','backNav','dropOffRate')
    if any(k not in metrics or metrics[k] is None for k in keys): return None
    if expected_time is None: return None
    values=[metrics[k] for k in keys]+[expected_time]
    if any(not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) or v<0 for v in values):
        raise ValueError('All measured inputs must be finite non-negative numbers')
    if expected_time<=0 or metrics['dropOffRate']>1: raise ValueError('Invalid expected time or drop-off fraction')
    return 100*min(1.0, .25*max(0,(metrics['avgTime']-expected_time)/max(expected_time,1))
               + .20*min(metrics['retries']/10,1)+.20*min(metrics['idleTime']/60,1)
               + .15*min(metrics['backNav']/5,1)+.20*min(metrics['dropOffRate'],1))

def combined(technical,human):
    if technical is None or human is None: return None
    if any(not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) or not 0<=v<=100 for v in (technical,human)):
        raise ValueError('Both scores must be finite and in 0–100')
    return round(.7*technical+.3*human,2)
