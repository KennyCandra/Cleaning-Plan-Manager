import { QRCodeSVG } from 'qrcode.react'

interface QrCodeProps {
  token: string
  roomName: string
  size: number
  className?: string
}

/** Always dark on white, in the dark theme too: phones struggle with inverted codes. */
export function QrCode({ token, roomName, size, className = '' }: QrCodeProps) {
  return (
    <QRCodeSVG
      value={token}
      size={size}
      level="M"
      marginSize={2}
      fgColor="#111111"
      title={`QR code for ${roomName}`}
      className={`shrink-0 rounded-lg ${className}`}
    />
  )
}
