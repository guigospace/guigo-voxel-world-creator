import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { loadWorld, saveWorld, WorldEditor } from '../scene/editor.js';
import type { WorldDocument } from '../core/types.js';

const NAME = /^[\w][\w -]{0,63}$/;
export const WORLD_SUFFIX = '.world.json';

/** World files inside one root folder. The file on disk is the truth; undo history lives in memory. */
export class Workspace {
  readonly root: string;
  private readonly open = new Map<string, { editor: WorldEditor; text: string }>();
  constructor(root: string, readonly folder = 'worlds') { mkdirSync(root, { recursive: true }); this.root = realpathSync(root); }

  /** Absolute path of a file inside the root; anything that escapes it (also through links) is refused. */
  path(file: string): string {
    const full = resolve(this.root, file);
    let existing = full;
    while (!existsSync(existing)) existing = dirname(existing);
    for (const p of [full, realpathSync(existing)]) {
      const rel = relative(this.root, p);
      if (rel.startsWith('..') || isAbsolute(rel)) throw new Error(`"${file}" is outside the workspace ${this.root}`);
    }
    return full;
  }
  worldFile(name: string): string {
    if (!NAME.test(name)) throw new Error(`Invalid world name "${name}" (letters, numbers, spaces, - and _)`);
    return this.path(join(this.folder, name + WORLD_SUFFIX));
  }
  list(): string[] {
    const dir = this.path(this.folder);
    return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(WORLD_SUFFIX)).map((f) => f.slice(0, -WORLD_SUFFIX.length)) : [];
  }
  /** Editor of a world; reloads it when the file was changed by someone else. */
  editor(name: string): WorldEditor {
    const file = this.worldFile(name);
    if (!existsSync(file)) throw new Error(`World "${name}" does not exist. Existing: ${this.list().join(', ') || '(none; use create_world)'}`);
    const text = readFileSync(file, 'utf8'), current = this.open.get(name);
    if (current && current.text === text) return current.editor;
    const editor = new WorldEditor(loadWorld(text));
    this.open.set(name, { editor, text });
    return editor;
  }
  create(name: string, doc: WorldDocument, overwrite = false): WorldEditor {
    const file = this.worldFile(name);
    if (existsSync(file) && !overwrite) throw new Error(`World "${name}" already exists; choose another name or pass overwrite: true`);
    const editor = new WorldEditor(doc);
    this.open.set(name, { editor, text: '' });
    this.save(name);
    return editor;
  }
  save(name: string): string {
    const entry = this.open.get(name), file = this.worldFile(name);
    if (!entry) throw new Error(`World "${name}" is not open`);
    entry.text = saveWorld(entry.editor.doc);
    this.write(file, entry.text);
    return file;
  }
  /** Writes through a temporary file so a crash never leaves half a document. */
  private write(file: string, data: string | Uint8Array): void {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, data);
    renameSync(tmp, file);
  }
  export(file: string, data: string | Uint8Array, overwrite = false): string {
    const full = this.path(file);
    if (existsSync(full) && !overwrite) throw new Error(`"${file}" already exists; pass overwrite: true to replace it`);
    this.write(full, data);
    return full;
  }
}
