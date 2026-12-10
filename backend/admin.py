"""Interactively provision a database administrator account."""

import getpass, uuid
from argon2 import PasswordHasher
from sqlalchemy import select
from .db import Session, User


def main():
    email = input("Administrator email: ").strip().lower()
    name = input("Display name: ").strip()
    password = getpass.getpass("Password (10+ characters): ")
    if "@" not in email or not name or len(password) < 10:
        raise SystemExit("Invalid email, name, or password")
    with Session() as db:
        if db.scalar(select(User).where(User.email == email)):
            raise SystemExit("Account already exists; no changes made")
        db.add(
            User(
                id=str(uuid.uuid4()),
                email=email,
                name=name,
                password=PasswordHasher().hash(password),
                role="SUPER_ADMIN",
            )
        )
        db.commit()
    print("Administrator created. No fixed credentials were enabled.")


if __name__ == "__main__":
    main()
