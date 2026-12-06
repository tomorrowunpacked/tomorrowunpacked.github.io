"""Original synthetic teaching example by Tomorrow Unpacked.

Run with Python 3.9+; no dependencies or network. Copy is by value at
execution time. This is a deterministic illustration, not an AI benchmark.
"""
import json

EVENTS = ("Keynote", "Workshop", "Panel")
ROOMS = ("Cedar", "Birch", "Elm")
SET_CEDAR = {"op": "set", "target": "Keynote", "room": "Cedar", "text": "Assign Keynote to Cedar."}
COPY_WORKSHOP = {"op": "copy", "target": "Workshop", "source": "Keynote", "text": "Copy Keynote's current room to Workshop."}
SET_BIRCH = {"op": "set", "target": "Keynote", "room": "Birch", "text": "Move Keynote to Birch."}
COPY_PANEL = {"op": "copy", "target": "Panel", "source": "Workshop", "text": "Copy Workshop's current room to Panel."}
SET_ELM = {"op": "set", "target": "Workshop", "room": "Elm", "text": "Move Workshop to Elm."}

def replay(operations):
    state = dict.fromkeys(EVENTS)
    snapshots = [dict(state)]
    for operation in operations:
        target = operation['target']
        if target not in state:
            raise ValueError('Unknown target')
        if operation['op'] == 'set':
            room = operation['room']
            if room not in ROOMS:
                raise ValueError('Unknown room')
        elif operation['op'] == 'copy':
            source = operation['source']
            if source not in state or state[source] is None:
                raise ValueError('Copy requires an assigned source')
            room = state[source]
        else:
            raise ValueError('Unknown operation')
        state[target] = room
        snapshots.append(dict(state))
    return snapshots

def examples():
    variants = [
        ('original', 'Original order', [SET_CEDAR, COPY_WORKSHOP, SET_BIRCH, COPY_PANEL, SET_ELM]),
        ('earlier', 'Move Keynote earlier', [SET_CEDAR, SET_BIRCH, COPY_WORKSHOP, COPY_PANEL, SET_ELM])
    ]
    return {'synthetic': True, 'model_tested': False,
            'copy_semantics': 'Copy the source room at the time of the instruction; no live link.',
            'events': list(EVENTS),
            'scenarios': [{'id': key, 'name': name, 'operations': ops, 'states': replay(ops)}
                          for key, name, ops in variants]}

if __name__ == '__main__':
    print(json.dumps(examples(), indent=2))
