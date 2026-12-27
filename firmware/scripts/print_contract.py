"""Print what an editor needs to know of the UI and pet contract as one JSON object, so it needs no
copy of it. Everything is read from the validator modules.

    python scripts/print_contract.py

{"screens": [id], "slots": [id],                  in the firmware's enum order
 "slotExamples": {slot: text},                     a sample of what the firmware puts in each slot
 "actions": [id],
 "elementTypes": {type: {"required": [key], "optional": [key]}},   element types of a theme.yaml
 "aligns": [value],                                values of a text element's `align`
 "petStates": [id], "petMotions": [id],            keys and `motion` values of a pet.yaml's `states`
 "canvas": px, "circle": {"center": px, "radius": px},   the square canvas and its visible circle
 "maxLabelChars": n, "maxNoticeChars": n, "noticeLines": n}       button labels and the notice
Any theme screen may use any slot and action: the contract does not restrict them per screen."""
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import pet_states, sprites, ui_contract as contract, ui_elements  # noqa: E402


def contract_data():
    return {"screens": contract.SCREENS, "slots": contract.SLOTS, "slotExamples": contract.SLOT_EXAMPLES,
            "actions": contract.ACTIONS,
            "elementTypes": {kind: {"required": required, "optional": optional}
                             for kind, (required, optional) in ui_elements.TYPES.items()},
            "aligns": ui_elements.ALIGNS,
            "petStates": pet_states.STATES, "petMotions": pet_states.MOTIONS,
            "canvas": sprites.CANVAS,
            "circle": {"center": ui_elements.CENTER, "radius": ui_elements.RADIUS},
            "maxLabelChars": contract.MAX_LABEL_CHARS, "maxNoticeChars": contract.MAX_NOTICE_CHARS,
            "noticeLines": contract.NOTICE_LINES}


if __name__ == "__main__":
    print(json.dumps(contract_data()))
