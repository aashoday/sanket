/** Runs a sign-in or sign-out. A thrown error counts as a failure, like a returned one. */
export async function attempt(action: () => Promise<boolean>): Promise<boolean> {
    try {
        return await action();
    } catch {
        return false;
    }
}
