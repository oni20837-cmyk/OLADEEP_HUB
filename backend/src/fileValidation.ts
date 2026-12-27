export function hasValidFileSignature(contentType: string, bytes: Buffer): boolean {
  switch (contentType) {
    case 'image/jpeg':
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    case 'image/png':
      return Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).equals(bytes.subarray(0, 8))
    case 'image/webp':
      return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    case 'application/pdf':
      return bytes.subarray(0, 5).toString('ascii') === '%PDF-'
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return bytes.length >= 4
        && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
        && bytes.includes(Buffer.from('[Content_Types].xml'))
        && bytes.includes(Buffer.from('word/document.xml'))
    case 'text/plain':
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        return !text.includes('\0')
      } catch {
        return false
      }
    default:
      return false
  }
}
