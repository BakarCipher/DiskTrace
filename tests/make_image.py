"""Build a tiny, genuine FAT32 filesystem with a live and deleted entry.
The deleted file's FAT chain is freed; its single data cluster remains intact.
No mount, external utility, or privileged disk access is needed.
"""

import struct
from pathlib import Path

LIVE = b"BakarCipher controlled live evidence\r\n"
DELETED = b"Deliberately deleted forensic test content.\r\n"


def make_image(path):
    sectors = 70000
    reserved = 32
    fat_sectors = 550
    data_start = reserved + 2 * fat_sectors
    boot = bytearray(512)
    boot[:3] = b"\xeb\x58\x90"
    boot[3:11] = b"MSWIN4.1"
    struct.pack_into(
        "<HBHBHHBHHHII",
        boot,
        11,
        512,
        1,
        reserved,
        2,
        0,
        0,
        0xF8,
        0,
        63,
        255,
        0,
        sectors,
    )
    struct.pack_into("<IHHIHH", boot, 36, fat_sectors, 0, 0, 2, 1, 6)
    boot[64] = 0x80
    boot[66] = 0x29
    struct.pack_into("<I", boot, 67, 0x1234ABCD)
    boot[71:82] = b"DISKTRACE  "
    boot[82:90] = b"FAT32   "
    boot[510:] = b"\x55\xaa"
    info = bytearray(512)
    struct.pack_into("<I", info, 0, 0x41615252)
    struct.pack_into("<III", info, 484, 0x61417272, 0xFFFFFFFF, 0xFFFFFFFF)
    info[510:] = b"\x55\xaa"
    fat = bytearray(fat_sectors * 512)
    for cluster, value in [
        (0, 0xFFFFFF8),
        (1, 0xFFFFFFF),
        (2, 0xFFFFFFF),
        (3, 0xFFFFFFF),
    ]:
        struct.pack_into("<I", fat, cluster * 4, value)
    directory = bytearray(512)

    def entry(name, cluster, content, deleted=False):
        e = bytearray(32)
        e[:11] = name
        e[11] = 0x20
        struct.pack_into("<H", e, 26, cluster)
        struct.pack_into("<I", e, 28, len(content))
        if deleted:
            e[0] = 0xE5
        return e

    directory[:32] = entry(b"LIVE    TXT", 3, LIVE)
    directory[32:64] = entry(b"DELETED TXT", 4, DELETED, True)
    with open(path, "wb") as f:
        f.truncate(sectors * 512)
        for sector, content in [
            (0, boot),
            (1, info),
            (6, boot),
            (reserved, fat),
            (reserved + fat_sectors, fat),
            (data_start, directory),
            (data_start + 1, LIVE),
            (data_start + 2, DELETED),
        ]:
            f.seek(sector * 512)
            f.write(content)
    return Path(path)


if __name__ == "__main__":
    import sys

    make_image(sys.argv[1] if len(sys.argv) > 1 else "controlled-fat32.img")
