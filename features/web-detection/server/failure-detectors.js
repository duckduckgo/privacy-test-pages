// Detectors that fail at run time, for trying how web detection records a failure (`aborted`, with the
// `failedAt` path and `abortError` message in the debug notification) and how `fails` catches one. They
// form the `detectorFailures` group, and run only on detector-failures.html.
//
// Each failing detector has a `_caught` twin with the same expression under `is: { fails: true }`, which
// holds, and so fires `<id>_caught`.

const PAGE = '/features/web-detection/detector-failures.html';
const GROUP = 'detectorFailures';

const tagName = (selector) => ({ element: { selector, field: 'tagName' } });
// A string where a boolean or number is needed
const STRING = { api: 'document.title' };

// [id, expression, what the page says to expect]
const FAILING = [
    ['only_none', { only: tagName('#wd-none'), is: 'P' }, "match.only: 'only' over no items"],
    ['only_many', { only: tagName('.wd-many'), is: 'LI' }, "match.only: 'only' over several items"],
    ['sum_wrong_type', { sum: [1, tagName('#wd-one')], is: 1 }, "match.sum.1.element: 'sum' takes numbers, got string"],
    ['all_wrong_type', { all: [true, STRING] }, "match.all.1.api: 'all' takes booleans, got string"],
    ['if_wrong_type', { if: STRING, then: true, else: false }, 'match.if.api: expected a boolean, got string'],
    ['where_not_list', { api: { path: 'document.title', where: { length: 0 } }, using: 'length', is: 1 }, 'match.api: `where` on a value that is not a list'],
    ['root_not_node', { element: { selector: 'p', root: [1] }, using: 'length', is: 0 }, 'match.using: a root is a selector, a node or a list of nodes'],
    ['bad_selector_config', { element: { selector: '[' }, using: 'length', is: 0 }, 'match.using: DOMException (the constructor of what the engine threw)'],
    [
        'bad_root_from_page',
        { element: { selector: 'p', root: { only: { element: { selector: '#wd-bad-root', field: 'textContent' } } } }, using: 'length', is: 0 },
        'match.using: DOMException, from the root selector read from the page'
    ],
    ['bad_xpath', { text: { xpath: '//[', pattern: 'x' } }, 'match.text: the constructor of what the engine threw (DOMException in Chromium)']
];

const failingPayload = { fireEvent: { type: 'action_payload_failing', data: { x: { value: { only: tagName('.wd-many') } } } } };

// [id, detector without triggers, what the page says to expect]
const OTHERS = [
    [
        'action_payload_uncaught',
        { actions: [failingPayload, { fireEvent: { type: 'action_payload_uncaught_after' } }] },
        "aborted at actions.0.fireEvent.data.x.value.only: 'only' over several items; nothing fires"
    ],
    [
        'action_payload_caught',
        { actions: [{ if: true, then: failingPayload, is: { fails: true } }, { fireEvent: { type: 'action_payload_caught_after' } }] },
        'the first fireEvent fails, `fails` beside it handles that, and action_payload_caught_after fires'
    ],
    [
        'control_ok',
        { match: { element: { selector: '#wd-one' }, using: 'length', is: 1 }, actions: { fireEvent: { type: 'control_ok' }, breakageReportData: {} } },
        'holds and fires control_ok'
    ]
];

const ON_PAGE = { context: { top: true }, urlPattern: { pathname: PAGE } };
const TRIGGERS = {
    auto: { state: 'enabled', runConditions: ON_PAGE, when: { intervalMs: [1000] } },
    breakageReport: { state: 'enabled', runConditions: ON_PAGE }
};

// The group, to add under `webDetection.settings.detectors`
function webDetectionGroup () {
    const group = {};
    for (const [id, expression] of FAILING) {
        group[id] = { triggers: TRIGGERS, match: expression, actions: { fireEvent: { type: id }, breakageReportData: {} } };
        group[`${id}_caught`] = {
            triggers: TRIGGERS,
            match: { expr: expression, is: { fails: true } },
            actions: { fireEvent: { type: `${id}_caught` }, breakageReportData: {} }
        };
    }
    for (const [id, detector] of OTHERS) {
        group[id] = { triggers: TRIGGERS, ...detector };
    }
    return group;
}

// What the page lists: each detector id with what it should give
const EXPECTED = [
    ...FAILING.flatMap(([id, , expect]) => [
        { id, expect: `aborted at ${expect}` },
        { id: `${id}_caught`, expect: `holds and fires ${id}_caught` }
    ]),
    ...OTHERS.map(([id, , expect]) => ({ id, expect }))
];

module.exports = { webDetectionGroup, EXPECTED, GROUP };
