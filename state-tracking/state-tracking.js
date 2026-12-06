/* Original deterministic teaching example. No model or external service calls. */
function replay(operations) {
  const state = {Keynote: null, Workshop: null, Panel: null};
  const snapshots = [{...state}];
  for (const op of operations) {
    if (!Object.hasOwn(state, op.target)) throw new Error('Unknown target');
    let room;
    if (op.op === 'set') {
      room = op.room;
      if (!['Cedar', 'Birch', 'Elm'].includes(room)) throw new Error('Unknown room');
    } else if (op.op === 'copy') {
      if (!Object.hasOwn(state, op.source) || state[op.source] === null)
        throw new Error('Copy requires an assigned source');
      room = state[op.source];
    } else throw new Error('Unknown operation');
    state[op.target] = room;
    snapshots.push({...state});
  }
  return snapshots;
}
if (typeof module !== 'undefined') module.exports = {replay};
if (typeof document !== 'undefined') {
  const root = document.getElementById('state-lab');
  if (root) {
    try {
      const data = JSON.parse(document.getElementById('state-data').textContent);
      const select = root.querySelector('select');
      const previous = root.querySelector('[data-previous]');
      const next = root.querySelector('[data-next]');
      const reset = root.querySelector('[data-reset]');
      const list = root.querySelector('[data-events]');
      const status = root.querySelector('[data-status]');
      const conclusion = root.querySelector('[data-conclusion]');
      let step = 0;
      function render() {
        const scenario = data.scenarios.find(s => s.id === select.value);
        const states = replay(scenario.operations);
        const state = states[step];
        list.replaceChildren();
        scenario.operations.forEach((op, i) => {
          const li = document.createElement('li');
          li.textContent = op.text;
          if (i < step) li.className = 'state-done';
          if (i === step - 1) {li.classList.add('state-current'); li.setAttribute('aria-current', 'step');}
          list.append(li);
        });
        for (const event of data.events) root.querySelector('[data-room="'+event+'"]').textContent = state[event] || 'Unassigned';
        const changed = step ? scenario.operations[step-1].target : null;
        for (const cell of root.querySelectorAll('[data-event]')) cell.classList.toggle('state-changed', cell.dataset.event === changed);
        status.textContent = step ? `Step ${step} of 5. ${scenario.operations[step-1].text} ${changed} is now in ${state[changed]}.` : 'Step 0 of 5. No rooms assigned yet.';
        conclusion.textContent = step === 5 ? `Final panel room: ${state.Panel}. Looking up the workshop's final room would give Elm, which is wrong for the panel.` : 'Copies keep the room they receive, even when the source event moves later.';
        previous.disabled = step === 0;
        next.disabled = step === 5;
      }
      select.addEventListener('change', () => {render();});
      previous.addEventListener('click', () => {step = Math.max(0, step - 1); render();});
      next.addEventListener('click', () => {step = Math.min(5, step + 1); render();});
      reset.addEventListener('click', () => {step = 0; render();});
      render();
      root.querySelector('[data-controls]').hidden = false;
      root.querySelector('[data-fallback]').hidden = true;
    } catch (error) {
      // Static tables and diagrams stay available if initialization fails.
      console.error('State tracking example could not initialize.', error);
    }
  }
}
