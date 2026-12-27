/** Windows drive/UNC absolute path syntax is recognisable even on POSIX hosts. */
export declare function isWindowsAbsolutePath(value: string): boolean;
export declare function isPathInside(root: string, target: string): boolean;
/** Walk every existing component from root down to target and reject links/reparse points. */
export declare function assertNoLinksBelow(rootAbs: string, targetAbs: string, label?: string): void;
/**
 * Resolve a user-supplied path inside `root` (creating the root if needed) and
 * verify every existing component. The returned absolute path is safe to use
 * as long as no external writer races the process; the trusted-apply boundary
 * additionally holds an exclusive lock and uses conditional replacement.
 */
export declare function resolveInsideRoot(root: string, userPath: string, options?: {
    label?: string;
    createRoot?: boolean;
}): string;
export declare function ensureDir(dir: string): string;
/** Atomic write: temp file in the same directory, fsync, then rename over the target. */
export declare function atomicWriteFile(file: string, data: string | Uint8Array, mode?: number): void;
export declare function atomicWriteJson(file: string, value: unknown): void;
export declare function readJsonFile<T>(file: string): T;
export declare function readTextFile(file: string): string;
export declare function pathExists(file: string): boolean;
