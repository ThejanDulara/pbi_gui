import json
import os
import re
from dotenv import load_dotenv
from flask import Flask, request, jsonify
from flask_cors import CORS
from sqlalchemy import select, distinct, inspect, text
from sqlalchemy.exc import IntegrityError

from db import SessionLocal, engine, Base
from models import Dashboard, DEFAULT_DATABASE_LINK

load_dotenv()  # local .env only

app = Flask(__name__)

# For dev: allow all. For production: set FRONTEND_ORIGIN in Railway.
frontend_origin = os.getenv("FRONTEND_ORIGIN", "*")
CORS(app, resources={r"/api/*": {"origins": frontend_origin}})

# Create tables (safe on startup)
Base.metadata.create_all(bind=engine)


def ensure_columns():
    """Safely add new columns to existing dashboards table on startup."""
    inspector = inspect(engine)
    if "dashboards" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("dashboards")}
    with engine.begin() as conn:
        if "database_link" not in cols:
            escaped_default = DEFAULT_DATABASE_LINK.replace("'", "''")
            conn.execute(
                text(
                    "ALTER TABLE dashboards "
                    f"ADD COLUMN database_link VARCHAR(1000) NOT NULL DEFAULT '{escaped_default}'"
                )
            )
        conn.execute(
            text(
                "UPDATE dashboards "
                "SET database_link = :default_link "
                "WHERE database_link IS NULL OR TRIM(database_link) = '' "
                "OR database_link = 'https://db.mtmgrouplk.agency/?tab=upload'"
            ),
            {"default_link": DEFAULT_DATABASE_LINK},
        )
        if "database_updated_by" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN database_updated_by VARCHAR(120) NULL DEFAULT NULL"
                )
            )
        if "refresh_times" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN refresh_times TEXT NULL DEFAULT NULL"
                )
            )


ensure_columns()


TIME_RE = re.compile(r"^([01]\d|2[0-3]):(00|30)$")


def parse_refresh_times(raw):
    if not raw:
        return []
    try:
        items = json.loads(raw) if isinstance(raw, str) else raw
    except (ValueError, TypeError):
        return []
    if not isinstance(items, list):
        return []
    cleaned = sorted({str(t).strip() for t in items if TIME_RE.match(str(t).strip())})
    return cleaned

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def bad_request(msg):
    return jsonify({"ok": False, "error": msg}), 400


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


@app.get("/api/options")
def options():
    """
    Returns distinct values for dropdowns
    """
    db = SessionLocal()
    try:
        categories = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.category)).order_by(Dashboard.category)
            ).all() if r[0]
        ]

        clients = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.client)).order_by(Dashboard.client)
            ).all() if r[0]
        ]

        created_bys = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.created_by)).order_by(Dashboard.created_by)
            ).all() if r[0]
        ]

        # 🔹 NEW
        published_accounts = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.published_account))
                .order_by(Dashboard.published_account)
            ).all() if r[0]
        ]

        updated_bys = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.updated_by))
                .order_by(Dashboard.updated_by)
            ).all() if r[0]
        ]

        database_updated_bys = [
            r[0] for r in db.execute(
                select(distinct(Dashboard.database_updated_by))
                .where(Dashboard.database_updated_by.isnot(None))
                .order_by(Dashboard.database_updated_by)
            ).all() if r[0]
        ]

        return jsonify({
            "ok": True,
            "categories": categories,
            "clients": clients,
            "created_bys": created_bys,
            "published_accounts": published_accounts,
            "updated_bys": updated_bys,
            "database_updated_bys": database_updated_bys,
        })
    finally:
        db.close()



@app.get("/api/dashboards")
def list_dashboards():
    """
    Optional filters:
      ?category=...&client=...&created_by=...
    """
    category = request.args.get("category", "").strip()
    client = request.args.get("client", "").strip()
    created_by = request.args.get("created_by", "").strip()
    database_updated_by = request.args.get("database_updated_by", "").strip()
    search = request.args.get("search", "").strip()

    db = SessionLocal()
    try:
        q = select(Dashboard).order_by(Dashboard.updated_at.desc(), Dashboard.id.desc())
        if category:
            q = q.where(Dashboard.category == category)
        if client:
            q = q.where(Dashboard.client == client)
        if created_by:
            q = q.where(Dashboard.created_by == created_by)
        if database_updated_by:
            q = q.where(Dashboard.database_updated_by == database_updated_by)
        if search:
            q = q.where(Dashboard.topic.ilike(f"%{search}%"))

        rows = db.execute(q).scalars().all()

        data = []
        for d in rows:
            data.append({
                "id": d.id,
                "category": d.category,
                "client": d.client,

                # 🔹 NEW
                "data_from": d.data_from.isoformat(),
                "data_to": d.data_to.isoformat(),
                "published_account": d.published_account,

                "created_by": d.created_by,
                "last_updated_date": d.last_updated_date.isoformat(),
                "updated_by": d.updated_by,
                "database_updated_by": d.database_updated_by,
                "topic": d.topic,
                "description": d.description,
                "link": d.link,
                "database_link": d.database_link or DEFAULT_DATABASE_LINK,
                "refresh_times": parse_refresh_times(d.refresh_times),
                "created_at": d.created_at.isoformat() if d.created_at else None,
                "updated_at": d.updated_at.isoformat() if d.updated_at else None,

                "user_id": d.user_id,
                "user_first_name": d.user_first_name,
                "user_last_name": d.user_last_name,
            })

        return jsonify({"ok": True, "items": data})
    finally:
        db.close()


@app.post("/api/dashboards")
def create_dashboard():
    payload = request.get_json(silent=True) or {}

    required_fields = [
        "category", "client",
        "data_from", "data_to",
        "created_by",
        "last_updated_date",
        "updated_by",
        "published_account",
        "published_account",
        "topic", "description", "link",
        "user_id"
    ]

    for f in required_fields:
        if not str(payload.get(f, "")).strip():
            return bad_request(f"'{f}' is required")

    # Basic link check
    link = payload["link"].strip()
    if not (link.startswith("http://") or link.startswith("https://")):
        return bad_request("link must start with http:// or https://")

    database_link = str(payload.get("database_link", "")).strip() or DEFAULT_DATABASE_LINK
    if not (database_link.startswith("http://") or database_link.startswith("https://")):
        return bad_request("database_link must start with http:// or https://")

    database_updated_by = str(payload.get("database_updated_by") or "").strip() or None

    db = SessionLocal()
    try:
        d = Dashboard(
            category=payload["category"].strip(),
            client=payload["client"].strip(),

            # 🔹 NEW
            data_from=payload["data_from"],
            data_to=payload["data_to"],

            created_by=payload["created_by"].strip(),
            last_updated_date=payload["last_updated_date"],
            updated_by=payload["updated_by"].strip(),
            database_updated_by=database_updated_by,

            # 🔹 NEW
            published_account=payload["published_account"].strip(),

            topic=payload["topic"].strip(),
            description=payload["description"].strip(),
            link=link,
            database_link=database_link,

            user_id=payload["user_id"],
            user_first_name=payload.get("user_first_name"),
            user_last_name=payload.get("user_last_name")
        )

        db.add(d)
        db.commit()
        db.refresh(d)
        return jsonify({"ok": True, "id": d.id})
    except IntegrityError as e:
        db.rollback()
        return jsonify({"ok": False, "error": "Database error"}), 500
    finally:
        db.close()

@app.put("/api/dashboards/<int:dashboard_id>")
def update_dashboard(dashboard_id):
    payload = request.get_json(silent=True) or {}

    required_fields = [
        "description",
        "last_updated_date",
        "updated_by",
        "data_from",
        "data_to",
        "published_account"
    ]
    for f in required_fields:
        if not str(payload.get(f, "")).strip():
            return bad_request(f"'{f}' is required")

    db = SessionLocal()
    try:
        d = db.get(Dashboard, dashboard_id)
        if not d:
            return jsonify({"ok": False, "error": "Dashboard not found"}), 404

        d.description = payload["description"].strip()
        d.last_updated_date = payload["last_updated_date"]
        d.updated_by = payload["updated_by"].strip()
        if str(payload.get("created_by") or "").strip():
            d.created_by = payload["created_by"].strip()

        # 🔹 NEW
        d.data_from = payload["data_from"]
        d.data_to = payload["data_to"]
        d.published_account = payload["published_account"].strip()

        if "database_link" in payload:
            database_link = str(payload.get("database_link", "")).strip() or DEFAULT_DATABASE_LINK
            if not (database_link.startswith("http://") or database_link.startswith("https://")):
                return bad_request("database_link must start with http:// or https://")
            d.database_link = database_link

        if "database_updated_by" in payload:
            d.database_updated_by = str(payload.get("database_updated_by") or "").strip() or None

        db.commit()
        return jsonify({"ok": True})
    finally:
        db.close()


@app.put("/api/dashboards/refresh-schedule")
def update_refresh_schedule():
    payload = request.get_json(silent=True) or {}
    raw_times = payload.get("times", [])
    apply_to = str(payload.get("apply_to", "all")).strip().lower()
    dashboard_ids = payload.get("dashboard_ids", [])

    if not isinstance(raw_times, list):
        return bad_request("'times' must be a list")

    cleaned_times = []
    for t in raw_times:
        val = str(t).strip()
        if not TIME_RE.match(val):
            return bad_request(f"Invalid time '{val}'. Expected HH:00 or HH:30 in 24h format.")
        cleaned_times.append(val)
    cleaned_times = sorted(set(cleaned_times))
    serialized = json.dumps(cleaned_times) if cleaned_times else None

    if apply_to not in ("all", "specific"):
        return bad_request("'apply_to' must be 'all' or 'specific'")

    db = SessionLocal()
    try:
        if apply_to == "all":
            rows = db.execute(select(Dashboard)).scalars().all()
        else:
            if not isinstance(dashboard_ids, list) or len(dashboard_ids) == 0:
                return bad_request("Please select at least one dashboard")
            ids = []
            for did in dashboard_ids:
                try:
                    ids.append(int(did))
                except (ValueError, TypeError):
                    return bad_request(f"Invalid dashboard id: {did}")
            rows = db.execute(select(Dashboard).where(Dashboard.id.in_(ids))).scalars().all()

        for d in rows:
            d.refresh_times = serialized

        db.commit()
        return jsonify({
            "ok": True,
            "updated_count": len(rows),
            "times": cleaned_times,
        })
    except Exception as e:
        db.rollback()
        return jsonify({"ok": False, "error": str(e)}), 500
    finally:
        db.close()


@app.delete("/api/dashboards/<int:dashboard_id>")
def delete_dashboard(dashboard_id):
    db = SessionLocal()
    try:
        d = db.get(Dashboard, dashboard_id)
        if not d:
            return jsonify({"ok": False, "error": "Dashboard not found"}), 404
            
        db.delete(d)
        db.commit()
        return jsonify({"ok": True})
    except Exception as e:
        db.rollback()
        return jsonify({"ok": False, "error": str(e)}), 500
    finally:
        db.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")))
