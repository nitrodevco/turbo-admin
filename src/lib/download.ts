/**
 * Hands a file to the browser as a download named `name`. A file from the admin API needs the
 * session's header, which a plain link can't carry, so it is fetched as a blob and saved from here.
 */
export const saveFile = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Not at once: the browser may still be reading it when the click returns.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
