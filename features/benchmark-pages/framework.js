// A small client-side UI runtime in the style of React or Preact. Components describe the UI as a tree
// of virtual nodes; a store holds the state; each state change renders the whole tree again and patches
// only what changed in the DOM, batched to the next animation frame. Real sites run a far larger
// framework, but the work has the same shape: big state in the JS heap, rendering, diffing and patching.

export function h(type, props, ...children) {
    return { type, props: props || {}, children: normalize(children) };
}

function normalize(children) {
    const out = [];
    for (const child of children.flat(Infinity)) {
        if (child === null || child === undefined || child === false) continue;
        out.push(typeof child === 'object' ? child : { type: '#text', text: String(child), props: {} });
    }
    return out;
}

/** Expands function components until only elements and text remain at this level. */
function expand(vnode) {
    while (typeof vnode.type === 'function') vnode = vnode.type({ ...vnode.props, children: vnode.children });
    return vnode;
}

function setProps(node, oldProps, newProps) {
    for (const name of Object.keys(oldProps)) {
        if (!(name in newProps) && name !== 'key') {
            if (name.startsWith('on')) node.__handlers[name.slice(2).toLowerCase()] = null;
            else if (name === 'class') node.className = '';
            else node.removeAttribute(name);
        }
    }
    for (const [name, value] of Object.entries(newProps)) {
        if (name === 'key' || oldProps[name] === value) continue;
        if (name.startsWith('on')) {
            const event = name.slice(2).toLowerCase();
            if (!node.__handlers) node.__handlers = {};
            if (!(event in node.__handlers)) node.addEventListener(event, (e) => node.__handlers[event] && node.__handlers[event](e));
            node.__handlers[event] = value;
        } else if (name === 'class') {
            node.className = value;
        } else if (name === 'style') {
            node.style.cssText = value;
        } else if (value === false || value === null || value === undefined) {
            node.removeAttribute(name);
        } else {
            node.setAttribute(name, value === true ? '' : String(value));
        }
    }
}

function create(vnode) {
    vnode = expand(vnode);
    if (vnode.type === '#text') {
        vnode.dom = document.createTextNode(vnode.text);
        return vnode;
    }
    const node = document.createElement(vnode.type);
    setProps(node, {}, vnode.props);
    vnode.children = vnode.children.map(create);
    for (const child of vnode.children) node.append(child.dom);
    vnode.dom = node;
    return vnode;
}

function patch(old, next) {
    next = expand(next);
    if (old.type !== next.type) {
        const created = create(next);
        old.dom.replaceWith(created.dom);
        return created;
    }
    next.dom = old.dom;
    if (next.type === '#text') {
        if (old.text !== next.text) next.dom.data = next.text;
        return next;
    }
    setProps(next.dom, old.props, next.props);
    next.children = patchChildren(next.dom, old.children, next.children);
    return next;
}

function patchChildren(parent, oldChildren, newChildren) {
    const keyed = new Map();
    oldChildren.forEach((child, i) => keyed.set(child.props.key ?? `#${i}`, child));
    const result = newChildren.map((child, i) => {
        const key = child.props.key ?? `#${i}`;
        const old = keyed.get(key);
        if (!old) return create(child);
        keyed.delete(key);
        return patch(old, child);
    });
    for (const unused of keyed.values()) unused.dom.remove();
    // Put the children in order, moving only the nodes that are out of place.
    let anchor = null;
    for (let i = result.length - 1; i >= 0; i--) {
        const node = result[i].dom;
        if (node.parentNode !== parent || node.nextSibling !== anchor) parent.insertBefore(node, anchor);
        anchor = node;
    }
    return result;
}

/** Renders `view(state)` into `container` and again after every store change, once per frame at most. */
export function mount(container, store, view) {
    let tree = create(view(store.getState()));
    container.append(tree.dom);
    let scheduled = false;
    store.subscribe(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            tree = patch(tree, view(store.getState()));
        });
    });
}

export function createStore(initial) {
    let state = initial;
    const listeners = new Set();
    return {
        getState: () => state,
        setState(change) {
            state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
            for (const listener of listeners) listener(state);
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
