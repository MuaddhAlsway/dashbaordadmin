const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
];

const BLOCKED_TYPES = [
  'application/x-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-bat',
  'application/x-sh',
  'application/x-php',
  'application/x-perl',
  'application/x-ruby',
  'application/x-python',
  'application/x-java',
  'application/x-javascript',
  'text/x-php',
  'text/x-perl',
  'text/x-shellscript',
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const DANGEROUS_EXTENSIONS = [
  '.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.pif',
  '.php', '.php3', '.php4', '.php5', '.php7', '.phtml',
  '.pl', '.py', '.rb', '.cgi', '.fcgi',
  '.jsp', '.jspx', '.asp', '.aspx', '.asa', '.asax',
  '.sh', '.bash', '.csh', '.ksh',
  '.jar', '.class',
  '.swf', '.action',
];

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  warnings: string[];
}

export function validateFileUpload(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  const warnings: string[] = [];

  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: `File size exceeds maximum limit of ${MAX_FILE_SIZE / 1024 / 1024}MB`, warnings };
  }

  // Check for empty file
  if (file.size === 0) {
    return { valid: false, error: 'File is empty', warnings };
  }

  // Check file extension
  const ext = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
  if (DANGEROUS_EXTENSIONS.includes(ext)) {
    return { valid: false, error: `File type '${ext}' is not allowed`, warnings };
  }

  // Check MIME type (blocked)
  if (BLOCKED_TYPES.includes(file.type.toLowerCase())) {
    return { valid: false, error: `File type '${file.type}' is not allowed`, warnings };
  }

  // Check MIME type (allowed)
  if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
    warnings.push(`File type '${file.type}' is not commonly allowed`);
  }

  // Check for double extensions (e.g., file.php.jpg)
  const parts = file.name.split('.');
  if (parts.length > 2) {
    const dangerousParts = parts.slice(1, -1).map(p => `.${p.toLowerCase()}`);
    if (dangerousParts.some(p => DANGEROUS_EXTENSIONS.includes(p))) {
      return { valid: false, error: 'Suspicious file name detected', warnings };
    }
  }

  // Check for null bytes
  if (file.name.includes('%00') || file.name.includes('\0')) {
    return { valid: false, error: 'Invalid file name', warnings };
  }

  // Check for very long file names
  if (file.name.length > 255) {
    return { valid: false, error: 'File name too long', warnings };
  }

  return { valid: true, warnings };
}

export function sanitizeFileName(filename: string): string {
  // Remove path information
  let sanitized = filename.replace(/[^a-zA-Z0-9._-]/g, '_');

  // Limit length
  if (sanitized.length > 255) {
    const ext = sanitized.substring(sanitized.lastIndexOf('.'));
    sanitized = sanitized.substring(0, 255 - ext.length) + ext;
  }

  // Remove dangerous characters
  sanitized = sanitized.replace(/\.{2,}/g, '.');
  sanitized = sanitized.replace(/^\.+/, '');
  sanitized = sanitized.replace(/\.+$/, '');

  return sanitized;
}
