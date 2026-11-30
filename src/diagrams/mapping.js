// ---------------------------------------------------------------------------
// A mapping as a diagram (PlantUML): the EHDS model and the Belgian model side by
// side, each as one box with its elements as a tree, an arrow per mapping line
// from the EHDS element to the Belgian element. Solid = mapped, dashed = partial
// (inexact) or still to confirm (*TODO* in the comment); grey = not mapped;
// italics = grouping element (config mappings.groupers).
// ---------------------------------------------------------------------------

import { completeDifferential, STAGE_COLORS } from './modelgram.js';

const MONO = 'Courier New';
const TECHNICAL = /^(Base|Element|BackboneElement|Resource|DomainResource)\./;
const SOLID = new Set(['equivalent', 'equal', 'wider', 'subsumes', 'narrower', 'specializes', 'source-is-narrower-than-target', 'source-is-broader-than-target']);

/**
 * source, target: StructureDefinitions; lines: the mapping lines (code, status, targets[{code,
 * relationship, comment}]); groupers: ids of the EHDS grouping elements (never mapped).
 */
export function mappingToPlantUML({ source, target, lines, groupers = [], sourceBg = STAGE_COLORS.draft, targetBg = STAGE_COLORS.published }) {
  const grouping = new Set(groupers);
  const byCode = new Map(lines.map((l) => [l.code, l]));
  const arrows = lines.flatMap((l) => (l.status === 'mapped' ? l.targets.filter((t) => t.code).map((t) => ({ from: l.code, to: t.code, dashed: isPartial(t) })) : []));
  const mappedTargets = new Set(arrows.map((a) => a.to));

  const src = tree(source, () => []);
  const tgt = tree(target, (ids) => ids.filter((id) => mappedTargets.has(id)));

  const out = [
    '@startuml',
    'hide circle',
    'hide methods',
    'hide stereotype',
    'skinparam classAttributeIconSize 0',
    'skinparam nodesep 140',
    'skinparam shadowing false',
    '',
    box(source, 'EHDS', sourceBg, src, (n) => (grouping.has(n.id) ? 'grouper' : byCode.get(n.id)?.status === 'mapped' ? 'mapped' : 'grey')),
    '',
    box(target, 'BE', targetBg, tgt, (n) => (mappedTargets.has(n.id) ? 'mapped' : 'grey')),
    '',
  ];
  const seen = new Set();
  for (const a of arrows) {
    const from = src.nodes.get(a.from);
    const to = tgt.nodes.get(a.to);
    if (!from || !to) continue; // unknown element: listed on the Problems page
    // -r-> rather than "left to right direction": with that, Graphviz draws some arrows backwards
    const line = `EHDS::${from.port} ${a.dashed ? '.r.>' : '-r->'} BE::${to.port}`;
    if (!seen.has(line)) out.push(line);
    seen.add(line);
  }
  out.push('', 'legend bottom', '  solid = mapped · dashed = partial / to confirm · <color:gray>grey = not mapped</color>', 'endlegend', '@enduml');
  return out.join('\n');
}

function isPartial(t) {
  return !SOLID.has(t.relationship) || /\*?TODO\*?/i.test(t.comment ?? '');
}

/**
 * The elements drawn for a model: all of a logical model (snapshot); of a profile only what it
 * changes (differential, with parents) plus the mapped elements - a resource has too many.
 */
function tree(sd, extra) {
  const snap = sd.snapshot?.element ?? [];
  let elements;
  if (sd.kind === 'logical' || !snap.length) {
    elements = snap.length ? snap : completeDifferential(sd);
  } else {
    const ids = new Set(completeDifferential(sd).map((e) => e.id ?? e.path));
    for (const id of extra(snap.map((e) => e.id ?? e.path))) for (const a of ancestors(id)) ids.add(a);
    elements = snap.filter((e) => ids.has(e.id ?? e.path));
  }
  // id, extension, modifierExtension... that every element inherits are noise here, unless mapped
  elements = elements.filter((e) => (e.id ?? e.path).includes('.') && !(e.slicing && !e.sliceName)
    && (!TECHNICAL.test(e.base?.path ?? '') || extra([e.id ?? e.path]).length));

  const nodes = new Map();
  const roots = [];
  for (const e of elements) {
    const id = e.id ?? e.path;
    const node = { id, name: lastSegment(id), card: `${e.min ?? 0}..${e.max ?? '*'}`, children: [] };
    nodes.set(id, node);
    const parent = nodes.get(parentId(id));
    (parent ? parent.children : roots).push(node);
  }
  // The arrows find a member by its name: a name used twice in a box is drawn with its parent.
  const count = new Map();
  for (const n of nodes.values()) count.set(n.name, (count.get(n.name) ?? 0) + 1);
  for (const n of nodes.values()) {
    const parent = nodes.get(parentId(n.id));
    n.label = count.get(n.name) > 1 && parent ? `${parent.name}.${n.name}` : n.name;
    n.port = n.label.replace(/\[x\]$/, '');
  }
  return { roots, nodes };
}

function box(sd, alias, bg, { roots }, style) {
  const base = sd.baseDefinition?.split('/').pop();
  const title = `**${sd.name}**${base && !['Base', 'Element', 'DomainResource', 'Resource'].includes(base) ? ` (${base})` : ''}`;
  const rows = [];
  // a parent is not greyed when something below it is mapped
  const live = (n) => style(n) !== 'grey' || n.children.some(live);
  // The tree lines are drawn as text in a monospaced font, so they always align; the element names
  // keep the normal font. Not PlantUML's |_ tree: with it, the arrows go to the box, not the element.
  const walk = (nodes, prefix) =>
    nodes.forEach((n, i) => {
      const last = i === nodes.length - 1;
      const text = `${n.label} ${n.card}`;
      const kind = style(n) === 'grey' && n.children.some(live) ? 'parent' : style(n);
      const shown = kind === 'grey' ? `<color:gray>${text}</color>` : kind === 'grouper' ? `<i>${n.label}</i> ${n.card}` : text;
      rows.push(`<font:${MONO}>${prefix}${last ? '└─' : '├─'} </font>${shown}`);
      walk(n.children, `${prefix}${last ? '   ' : '│  '}`);
    });
  walk(roots, '');
  return [`class "${title}" as ${alias} ${bg} {`, ...rows, '}'].join('\n');
}

function ancestors(id) {
  const parts = id.split('.');
  return parts.slice(1).map((_, i) => parts.slice(0, i + 2).join('.'));
}

function parentId(id) {
  const i = id.lastIndexOf('.');
  return i > 0 ? id.slice(0, i) : null;
}

function lastSegment(id) {
  return id.slice(id.lastIndexOf('.') + 1);
}
