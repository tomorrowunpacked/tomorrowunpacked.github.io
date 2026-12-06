(function () {
  'use strict';

  const PRECISIONS = ['float', '8', '4', '3', '2'];
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAP = { left: 44, top: 14, side: 268 };

  // This is inference only. Training and quantization are recorded in the
  // downloadable experiment; this view uses those already-frozen weights.
  function forward(model, input) {
    const hiddenPre = model.b1.map(function (bias, j) {
      return input[0] * model.W1[0][j] + input[1] * model.W1[1][j] + bias;
    });
    const hidden = hiddenPre.map(Math.tanh);
    const terms = hidden.map(function (value, j) { return value * model.W2[j][0]; });
    const logit = terms.reduce(function (sum, term) { return sum + term; }, 0) + model.b2[0];
    return { logit: logit, prediction: logit >= 0 ? 1 : 0, hiddenPre: hiddenPre, hidden: hidden, terms: terms };
  }

  function xy(input) {
    return [MAP.left + (input[0] + 1) * MAP.side / 2, MAP.top + (1 - input[1]) * MAP.side / 2];
  }

  // Grid samples include both endpoints. Each is drawn over its nearest-point
  // cell (half-width at the domain edge), not over a shifted 81-bin axis.
  function cellEdges(axis, i) {
    return [i === 0 ? -1 : (axis[i - 1] + axis[i]) / 2,
      i === axis.length - 1 ? 1 : (axis[i] + axis[i + 1]) / 2];
  }

  function regionPath(grid, precision) {
    const classes = grid.classes[precision];
    const n = grid.size;
    let path = '';
    for (let row = 0; row < n; row += 1) {
      const yEdges = cellEdges(grid.axis, row);
      let col = 0;
      while (col < n) {
        if (classes[row * n + col] !== 1) { col += 1; continue; }
        const start = col;
        while (col < n && classes[row * n + col] === 1) col += 1;
        const xLeft = cellEdges(grid.axis, start)[0];
        const xRight = cellEdges(grid.axis, col - 1)[1];
        const topLeft = xy([xLeft, yEdges[1]]);
        const bottomRight = xy([xRight, yEdges[0]]);
        const f = function (value) { return value.toFixed(5); };
        path += 'M' + f(topLeft[0]) + ',' + f(topLeft[1]) +
          'H' + f(bottomRight[0]) + 'V' + f(bottomRight[1]) +
          'H' + f(topLeft[0]) + 'Z';
      }
    }
    return path;
  }

  function truthPath() {
    const points = [];
    for (let i = 0; i <= 200; i += 1) {
      const x = -1 + i / 100;
      const p = xy([x, 0.5 * Math.sin(3 * x)]);
      points.push((i ? 'L' : 'M') + p[0].toFixed(5) + ',' + p[1].toFixed(5));
    }
    return points.join('');
  }

  function validate(data) {
    if (data.seed !== 7 || data.grid.size !== 81 || data.grid.axis.length !== 81) {
      throw new Error('Unexpected figure dataset.');
    }
    PRECISIONS.forEach(function (precision) {
      const model = data.models[precision];
      if (!model || model.W1.length !== 2 || model.W1.some(function (row) { return row.length !== 16; }) ||
          model.W2.length !== 16 || model.W2.some(function (row) { return row.length !== 1; }) ||
          model.b1.length !== 16 || model.b2.length !== 1 ||
          data.grid.classes[precision].length !== 81 * 81 ||
          data.grid.classes[precision].some(function (value) { return value !== 0 && value !== 1; })) {
        throw new Error('Incomplete figure dataset.');
      }
      const allNumbers = model.W1.flat().concat(model.W2.flat(), model.b1, model.b2);
      if (!allNumbers.every(Number.isFinite)) throw new Error('Non-finite model value.');
      const row = data.rows.find(function (item) { return item.precision === precision; });
      if (!row || row.seed !== 7 || row.n !== 4000) throw new Error('Unexpected evaluation row.');
      ['near', 'far'].forEach(function (name) {
        const trace = data.examples[name].traces[precision];
        const result = forward(model, trace.x);
        if (Math.abs(result.logit - trace.logit) > 1e-10 || result.prediction !== trace.class) {
          throw new Error('The browser calculation does not match the recorded result.');
        }
      });
    });
    return true;
  }

  function svgElement(name, attributes, text) {
    const element = document.createElementNS(SVG_NS, name);
    Object.keys(attributes || {}).forEach(function (key) { element.setAttribute(key, attributes[key]); });
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function makeMap(svg, grid, precision) {
    const group = svgElement('g', { 'data-qz-drawing': '' });
    group.appendChild(svgElement('rect', { x: MAP.left, y: MAP.top, width: MAP.side, height: MAP.side, class: 'qz-grid-zero' }));
    const regions = svgElement('path', { class: 'qz-grid-one', d: regionPath(grid, precision), 'shape-rendering': 'crispEdges' });
    group.appendChild(regions);
    group.appendChild(svgElement('path', { class: 'qz-truth-line', d: truthPath() }));
    group.appendChild(svgElement('rect', { x: MAP.left, y: MAP.top, width: MAP.side, height: MAP.side, class: 'qz-map-frame' }));
    [-1, 0, 1].forEach(function (value) {
      const point = xy([value, value]);
      group.appendChild(svgElement('line', { x1: point[0], y1: 282, x2: point[0], y2: 287, class: 'qz-map-tick' }));
      group.appendChild(svgElement('text', { x: point[0], y: 303, 'text-anchor': 'middle' }, String(value).replace('-', '−')));
      group.appendChild(svgElement('line', { x1: 39, y1: point[1], x2: 44, y2: point[1], class: 'qz-map-tick' }));
      group.appendChild(svgElement('text', { x: 34, y: point[1] + 4, 'text-anchor': 'end' }, String(value).replace('-', '−')));
    });
    group.appendChild(svgElement('text', { x: 178, y: 325, 'text-anchor': 'middle', class: 'qz-axis-title' }, 'Input x₁'));
    group.appendChild(svgElement('text', { transform: 'translate(13 148) rotate(-90)', 'text-anchor': 'middle', class: 'qz-axis-title' }, 'Input x₂'));
    const marker = svgElement('g', { 'aria-hidden': 'true' });
    marker.appendChild(svgElement('circle', { r: 6, class: 'qz-marker-outer' }));
    marker.appendChild(svgElement('circle', { r: 2.3, class: 'qz-marker-inner' }));
    group.appendChild(marker);
    svg.appendChild(group);
    return { regions: regions, marker: marker };
  }

  function fixed(value, places) {
    const result = value.toFixed(places === undefined ? 4 : places);
    return /^-0\.0+$/.test(result) ? result.slice(1) : result.replace('-', '−');
  }

  function label(precision) { return precision === 'float' ? 'Original float64' : precision + '-bit rounding'; }

  function mount(root, data) {
    validate(data);
    const select = root.querySelector('[data-qz-precision]');
    const floatMap = makeMap(root.querySelector('[data-qz-map="float"]'), data.grid, 'float');
    const selectedMap = makeMap(root.querySelector('[data-qz-map="selected"]'), data.grid, select.value);
    let exampleName = 'near';
    const find = function (selector) { return root.querySelector(selector); };
    const set = function (name, text) { find('[data-qz-value="' + name + '"]').textContent = text; };
    const rows = Object.fromEntries(data.rows.map(function (row) { return [row.precision, row]; }));
    function metric(name, count, denominator) {
      const cell = find('[data-qz-value="' + name + '"]');
      cell.replaceChildren(document.createTextNode(count.toLocaleString('en-US') + ' / ' + denominator.toLocaleString('en-US')));
      const rate = document.createElement('span');
      rate.textContent = fixed(100 * count / denominator, 3) + '%';
      cell.appendChild(rate);
    }
    function render() {
      const precision = select.value;
      const example = data.examples[exampleName];
      const input = example.traces.float.x;
      const floatResult = forward(data.models.float, input);
      const selectedResult = forward(data.models[precision], input);
      const selectedName = label(precision);
      selectedMap.regions.setAttribute('d', regionPath(data.grid, precision));
      const point = xy(input);
      [floatMap, selectedMap].forEach(function (map) { map.marker.setAttribute('transform', 'translate(' + point.join(' ') + ')'); });
      find('[data-qz-selected-label]').textContent = selectedName;
      find('#qz-map-selected-title').textContent = 'Predictions: ' + selectedName.toLowerCase();
      ['trace', 'metrics'].forEach(function (name) { find('[data-qz-' + name + '-label]').textContent = precision === 'float' ? 'Original' : precision + '-bit'; });
      root.querySelectorAll('[data-qz-example]').forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.qzExample === exampleName)); });
      const selectionNote = exampleName === 'near' ? 'The test input with the original score closest to zero.' : 'The test input with the largest absolute original score.';
      find('[data-qz-point-info]').textContent = selectionNote + ' x₁ = ' + fixed(input[0]) + ', x₂ = ' + fixed(input[1]) + '. True class: ' + example.truth + '. These two examples illustrate the mechanism; the table below uses every test input.';
      const resultWord = function (result) { return result.prediction === example.truth ? 'correct' : 'incorrect'; };
      find('[data-qz-summary]').textContent = 'Original: class ' + floatResult.prediction + ' (' + resultWord(floatResult) + '). ' + selectedName + ': class ' + selectedResult.prediction + ' (' + resultWord(selectedResult) + '). ' + (floatResult.prediction === selectedResult.prediction ? 'The prediction stays the same.' : 'The prediction changes.');
      [['float', floatResult], ['selected', selectedResult]].forEach(function (pair) {
        const key = pair[0];
        const result = pair[1];
        const model = data.models[key === 'float' ? 'float' : precision];
        set('weight-' + key, fixed(model.W1[0][0], 6));
        set('contribution-' + key, fixed(input[0] * model.W1[0][0], 6));
        set('sum-' + key, fixed(result.terms.reduce(function (sum, value) { return sum + value; }, 0), 6));
        set('bias-' + key, fixed(model.b2[0], 6));
        set('score-' + key, fixed(result.logit, 6));
        set('prediction-' + key, String(result.prediction));
      });
      find('[data-qz-scale]').textContent = precision === 'float' ? 'No rounding selected. Both maps use the same original weights.' :
        'This setting allows ' + (2 ** Number(precision) - 1) + ' equally spaced weight values. Step size in the first matrix: ' + fixed(data.scales[precision].W1, 6) + '; in the second: ' + fixed(data.scales[precision].W2, 6) + '. Each matrix has its own scale.';
      metric('correct-float', rows.float.correct_n, rows.float.n);
      metric('correct-selected', rows[precision].correct_n, rows[precision].n);
      metric('changed-float', 0, rows.float.n);
      metric('changed-selected', rows[precision].changed_n, rows[precision].n);
      const row = rows[precision];
      find('[data-qz-flips]').textContent = precision === 'float' ? 'Both columns use the original model, so no predictions change.' :
        'Of the ' + row.changed_n + ' changed predictions, ' + row.wrong_to_right + ' went from wrong to right and ' + row.right_to_wrong + ' went from right to wrong.';
    }
    select.addEventListener('change', render);
    root.querySelectorAll('[data-qz-example]').forEach(function (button) {
      button.addEventListener('click', function () { exampleName = button.dataset.qzExample; render(); });
    });
    render();
    find('[data-qz-live]').hidden = false;
    find('[data-qz-fallback]').hidden = true;
  }

  async function init(root) {
    try {
      const response = await fetch(root.dataset.source, { credentials: 'omit', cache: 'default' });
      if (!response.ok) throw new Error('Figure data request failed.');
      mount(root, await response.json());
    } catch (error) {
      const message = root.querySelector('[data-qz-error]');
      message.textContent = 'Interactive controls could not load. The static figure and downloadable data remain available.';
      message.hidden = false;
    }
  }

  // Export the exact inference and geometry used above for reproducibility checks.
  if (typeof module === 'object' && module.exports) {
    module.exports = { forward: forward, validate: validate, xy: xy, cellEdges: cellEdges, regionPath: regionPath, truthPath: truthPath };
  }
  if (typeof document !== 'undefined') {
    const start = function () { document.querySelectorAll('[data-quantization-figure]').forEach(init); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }
}());
