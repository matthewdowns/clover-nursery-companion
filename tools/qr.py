"""QR codes for the hotspot card, as SVG: byte mode, error level M, versions 1 to 10. Up to 213 bytes."""

# For each version: codewords in all, those for errors in each block, blocks, and the alignment marks' centres.
VERSIONS = [(26, 10, 1, ()), (44, 16, 1, (6, 18)), (70, 26, 1, (6, 22)), (100, 18, 2, (6, 26)), (134, 24, 2, (6, 30)),
            (172, 16, 4, (6, 34)), (196, 18, 4, (6, 22, 38)), (242, 22, 4, (6, 24, 42)), (292, 22, 5, (6, 26, 46)),
            (346, 26, 5, (6, 28, 50))]
FORMAT = 0b101010000010010  # Level M with mask 0, and its own check bits


def times(a, b):
    """A product in the codes' field, GF(256) with 0x11D."""
    out = 0
    while b:
        out ^= a if b & 1 else 0
        a = a << 1 ^ (0x11D if a & 0x80 else 0)
        b >>= 1
    return out


def check_words(data, count):
    """The Reed-Solomon codewords that repair a block."""
    divisor, root = [1], 1
    for _ in range(count):
        divisor = [a ^ times(b, root) for a, b in zip([*divisor, 0], [0, *divisor])]
        root = times(root, 2)
    rest = [0] * count
    for byte in data:
        factor = byte ^ rest[0]
        rest = [a ^ times(b, factor) for a, b in zip([*rest[1:], 0], divisor[1:])]
    return rest


def codewords(data, version):
    """The message with its length, padding and check words, in the order they're drawn."""
    total, checks, blocks, _ = VERSIONS[version - 1]
    room = total - checks * blocks
    length = 16 if version >= 10 else 8
    bits = "0100" + format(len(data), f"0{length}b") + "".join(format(byte, "08b") for byte in data)
    bits = (bits + "0000")[:room * 8]
    bits += "0" * (-len(bits) % 8)
    words = [int(bits[at:at + 8], 2) for at in range(0, len(bits), 8)]
    words += [0xEC if n % 2 == 0 else 0x11 for n in range(room - len(words))]
    parts, at = [], 0
    for block in range(blocks):  # The last ones are a word longer when they don't share evenly.
        size = room // blocks + (block >= blocks - room % blocks)
        parts.append(words[at:at + size])
        at += size
    repairs = [check_words(part, checks) for part in parts]
    out = [part[n] for n in range(max(map(len, parts))) for part in parts if n < len(part)]
    return out + [repair[n] for n in range(checks) for repair in repairs]


def matrix(data):
    """Rows of dark (True) and light modules, without the quiet border."""
    for version, (total, checks, blocks, centres) in enumerate(VERSIONS, 1):
        if len(data) + (3 if version >= 10 else 2) <= total - checks * blocks:
            break
    else:
        raise ValueError("too long for a QR code")
    size = 17 + 4 * version
    grid = [[None] * size for _ in range(size)]

    def square(row, column, reach, dark):
        """A mark around a centre, with dark(ring) for each ring out from it."""
        for y in range(max(0, row - reach), min(size, row + reach + 1)):
            for x in range(max(0, column - reach), min(size, column + reach + 1)):
                grid[y][x] = dark(max(abs(y - row), abs(x - column)))

    for row, column in ((3, 3), (3, size - 4), (size - 4, 3)):
        square(row, column, 4, lambda ring: ring not in (2, 4))
    for n in range(8, size - 8):
        grid[6][n] = grid[n][6] = n % 2 == 0
    corners = {(6, 6), (6, size - 7), (size - 7, 6)}
    for row in centres:
        for column in centres:
            if (row, column) not in corners:
                square(row, column, 2, lambda ring: ring != 1)

    for n in range(15):
        bit = bool(FORMAT >> n & 1)
        row = n if n < 6 else n + 1 if n < 8 else size - 15 + n  # Up and down beside the left marks
        column = size - 1 - n if n < 8 else 7 if n == 8 else 14 - n  # Along under the top ones
        grid[row][8] = grid[8][column] = bit
    grid[size - 8][8] = True
    if version >= 7:
        rest = version << 12
        for shift in range(5, -1, -1):
            rest ^= 0x1F25 << shift if rest >> (shift + 12) & 1 else 0
        for n in range(18):
            bit = bool((version << 12 | rest) >> n & 1)
            grid[n // 3][size - 11 + n % 3] = grid[size - 11 + n % 3][n // 3] = bit

    bits = "".join(format(word, "08b") for word in codewords(data, version))
    place, upwards = 0, True
    for right in (*range(size - 1, 6, -2), 5, 3, 1):  # In pairs of columns, around the timing one
        for step in range(size):
            row = size - 1 - step if upwards else step
            for column in (right, right - 1):
                if grid[row][column] is None:
                    bit = place < len(bits) and bits[place] == "1"
                    grid[row][column] = bit != ((row + column) % 2 == 0)  # Mask 0
                    place += 1
        upwards = not upwards
    return grid


def svg(text, label):
    """An SVG drawing with its quiet border. label says what it is, for a screen reader."""
    grid = matrix(text.encode())
    side = len(grid) + 8
    path = "".join(f"M{x + 4} {y + 4}h1v1h-1z" for y, row in enumerate(grid) for x, dark in enumerate(row) if dark)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side} {side}" role="img" aria-label="{label}" '
            f'shape-rendering="crispEdges"><path fill="#fff" d="M0 0h{side}v{side}H0z"/><path d="{path}"/></svg>')
