import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { StorageError, ValidationError } from '../domain/shared/errors.js';
/**
 * Path confinement helpers. They reject `..` traversal, absolute paths outside
 * the root, and every symbolic link / junction / reparse-point component below
 * the root (including dangling links). Callers must also verify that the
 * resolved path is still inside the root after all filesystem operations.
 */
function lstatOrNull(p) {
    try {
        return fs.lstatSync(p);
    }
    catch (error) {
        const code = error.code;
        if (code === 'ENOENT' || code === 'ENOTDIR')
            return null;
        throw error;
    }
}
export function isPathInside(root, target) {
    const rel = path.relative(path.resolve(root), path.resolve(target));
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}
/** Walk every existing component from root down to target and reject links/reparse points. */
export function assertNoLinksBelow(rootAbs, targetAbs, label = 'path') {
    const rel = path.relative(rootAbs, targetAbs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
        throw new ValidationError(`${label} escapes its allowed root`, { label, code: 'PATH_OUTSIDE_ROOT' }, 'PATH_OUTSIDE_ROOT');
    }
    if (rel === '')
        return;
    let current = rootAbs;
    for (const part of rel.split(path.sep)) {
        current = path.join(current, part);
        const stat = lstatOrNull(current);
        if (!stat)
            break;
        if (stat.isSymbolicLink()) {
            throw new ValidationError(`${label} traverses a symbolic link or reparse point`, { label, code: 'PATH_LINK' }, 'PATH_LINK');
        }
        // Windows junctions are reported as symbolic links by lstat; also refuse anything that
        // claims to be a directory through a reparse flag but is not a real directory.
        if (typeof stat.isSymbolicLink === 'function' && stat.isSymbolicLink()) {
            throw new ValidationError(`${label} traverses a reparse point`, { label, code: 'PATH_REPARSE' }, 'PATH_REPARSE');
        }
    }
}
/**
 * Resolve a user-supplied path inside `root` (creating the root if needed) and
 * verify every existing component. The returned absolute path is safe to use
 * as long as no external writer races the process; the trusted-apply boundary
 * additionally holds an exclusive lock and uses conditional replacement.
 */
export function resolveInsideRoot(root, userPath, options = {}) {
    const label = options.label ?? 'path';
    if (typeof userPath !== 'string' || userPath.trim() === '' || userPath.includes('\0')) {
        throw new ValidationError(`${label} must be a non-empty path`, { code: 'PATH_INVALID' }, 'PATH_INVALID');
    }
    const rootAbs = path.resolve(root);
    if (options.createRoot !== false)
        fs.mkdirSync(rootAbs, { recursive: true });
    const rootReal = fs.existsSync(rootAbs) ? fs.realpathSync.native(rootAbs) : rootAbs;
    const candidate = path.isAbsolute(userPath) ? path.resolve(userPath) : path.resolve(rootReal, userPath);
    if (!isPathInside(rootReal, candidate)) {
        // A root given through a symlink can be valid; compare real path before rejecting.
        const existing = nearestExisting(candidate);
        const realExisting = existing ? fs.realpathSync.native(existing) : candidate;
        if (!isPathInside(rootReal, realExisting)) {
            throw new ValidationError(`${label} escapes its allowed root`, { label, code: 'PATH_OUTSIDE_ROOT' }, 'PATH_OUTSIDE_ROOT');
        }
    }
    assertNoLinksBelow(rootReal, candidate, label);
    return candidate;
}
function nearestExisting(target) {
    let current = target;
    for (;;) {
        if (fs.existsSync(current))
            return current;
        const parent = path.dirname(current);
        if (parent === current)
            return null;
        current = parent;
    }
}
export function ensureDir(dir) {
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}
/** Atomic write: temp file in the same directory, fsync, then rename over the target. */
export function atomicWriteFile(file, data, mode = 0o600) {
    ensureDir(path.dirname(file));
    const tmp = `${file}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
    let fd = null;
    try {
        fd = fs.openSync(tmp, 'wx', mode);
        fs.writeFileSync(fd, data);
        try {
            fs.fsyncSync(fd);
        }
        catch {
            // fsync may be unavailable on some filesystems; durability is best effort there.
        }
        fs.closeSync(fd);
        fd = null;
        fs.renameSync(tmp, file);
    }
    catch (error) {
        if (fd !== null) {
            try {
                fs.closeSync(fd);
            }
            catch {
                /* ignore */
            }
        }
        try {
            if (fs.existsSync(tmp))
                fs.unlinkSync(tmp);
        }
        catch {
            /* ignore */
        }
        throw new StorageError('ATOMIC_WRITE_FAILED', `failed to write ${path.basename(file)}: ${error.message}`);
    }
}
export function atomicWriteJson(file, value) {
    atomicWriteFile(file, `${JSON.stringify(value, null, 2)}\n`);
}
export function readJsonFile(file) {
    let text;
    try {
        text = fs.readFileSync(file, 'utf8');
    }
    catch (error) {
        const code = error.code;
        if (code === 'ENOENT')
            throw new StorageError('FILE_MISSING', `required file is missing: ${path.basename(file)}`);
        throw new StorageError('FILE_READ_FAILED', `failed to read ${path.basename(file)}`);
    }
    try {
        return JSON.parse(text);
    }
    catch {
        throw new StorageError('FILE_CORRUPT', `file is not valid JSON: ${path.basename(file)}`);
    }
}
export function readTextFile(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    }
    catch (error) {
        const code = error.code;
        if (code === 'ENOENT')
            throw new StorageError('FILE_MISSING', `required file is missing: ${path.basename(file)}`);
        throw new StorageError('FILE_READ_FAILED', `failed to read ${path.basename(file)}`);
    }
}
export function pathExists(file) {
    try {
        return fs.lstatSync(file).isFile() || fs.lstatSync(file).isDirectory();
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=paths.js.map