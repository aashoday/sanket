/** Addresses of the checker files. A changed file gets a new folder, so browsers can cache it. */
import FILES from "./checker-files.json" with { type: "json" };

const folderOf = (file) => file.slice(0, file.lastIndexOf("/"));

/** @typedef {{ file: string, sha256: string }} Entry */

/**
 * `wasm` gives `wasm/<version>`. The version comes from every listed file in that folder.
 * @param {string} name
 * @param {readonly Entry[]} [files]
 */
export function folder(name, files = FILES) {
    const version = files
        .filter(({ file }) => folderOf(file) === name)
        .map(({ sha256 }) => sha256.slice(0, 8))
        .join("");
    return version ? `${name}/${version}` : name;
}

/**
 * The versioned path of a listed file. Other files keep their path.
 * @param {string} file
 * @param {readonly Entry[]} [files]
 */
export function versioned(file, files = FILES) {
    if (!files.some((entry) => entry.file === file)) return file;
    const name = folderOf(file);
    return `${folder(name, files)}/${file.slice(name.length + 1)}`;
}
