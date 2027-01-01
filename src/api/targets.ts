/** What a target is reached by: a folder on the server itself, or a server elsewhere. */
export type TargetProtocol = 'folder' | 'ftp' | 'ftps' | 'sftp';

export const PROTOCOLS: { value: TargetProtocol; label: string }[] = [
    { value: 'folder', label: 'Folder' },
    { value: 'ftp', label: 'FTP' },
    { value: 'ftps', label: 'FTPS' },
    { value: 'sftp', label: 'SFTP' },
];

/** The port a protocol uses when the target's is 0. */
export const DEFAULT_PORTS: Record<TargetProtocol, number> = { folder: 0, ftp: 21, ftps: 21, sftp: 22 };

/** A place the hotel publishes files to: its assets, or its client. */
export interface PublishTarget {
    id: number;
    name: string;
    protocol: TargetProtocol;
    host: string;
    port: number;
    user: string;
    hasPassword: boolean;
    remotePath: string;
    publicUrl: string;
    allowSelfSigned: boolean;
    /** The Cloudflare zone purged after a publish; empty when it purges none. */
    cloudflareZoneId: string;
    /** Whether it has a Cloudflare API token (never the token). */
    hasCloudflareToken: boolean;
    /** The SFTP host key trusted on first connection, once there has been one. */
    hostKey: string | null;
}

export interface PublishTargetInput {
    name: string;
    protocol: TargetProtocol;
    host: string;
    port: number;
    user: string;
    /** Null keeps the saved one; empty clears it. */
    password: string | null;
    remotePath: string;
    publicUrl: string;
    allowSelfSigned: boolean;
    /** Empty: no purge after a publish. */
    cloudflareZoneId: string;
    /** Null keeps the saved one; empty clears it. */
    cloudflareToken: string | null;
}

/** Where a target sends to, as one line: a folder's path, or the server, its port and its folder. */
export const addressOf = (target: PublishTarget) => {
    if (target.protocol === 'folder')
        return target.remotePath || '-';

    const port = target.port || DEFAULT_PORTS[target.protocol];
    const user = target.user ? `${target.user}@` : '';

    return `${user}${target.host}:${port}${target.remotePath.startsWith('/') ? '' : '/'}${target.remotePath}`;
};
