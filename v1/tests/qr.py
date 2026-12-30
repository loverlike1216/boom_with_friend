"""Optional independent QR check. Takes rendered PNG on stdin, writes URL to parent only."""
import sys
from io import BytesIO

import zxingcpp
from PIL import Image

result = zxingcpp.read_barcode(Image.open(BytesIO(sys.stdin.buffer.read())))
if result is None:
    raise SystemExit(1)
sys.stdout.write(result.text)
