/* The only settings. The Worker and the backup script both read them. */
export const NAMES = ['Alex', 'Blake', 'Casey', 'Drew', 'Emery']; // who can save picks
export const EXPIRES = Date.UTC(2030, 0, 1) / 1000; // stored picks delete themselves; set just after your event
