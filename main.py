from fastapi import FastAPI, Depends, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy import MetaData, Table, Column, Integer, String, Text, inspect
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
import os

from database import engine, SessionLocal, Base
from models import Item

app = FastAPI()

# Mount static files directory
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

# Dependency to get the database session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

class ColumnSchema(BaseModel):
    name: str
    type: Optional[str] = "text"

class TableSchema(BaseModel):
    table_name: str
    columns: List[ColumnSchema]

class ItemBase(BaseModel):
    name: str
    description: Optional[str] = None

class ItemCreate(ItemBase):
    pass

class ItemSchema(ItemBase):
    id: int
    model_config = {"from_attributes": True}


@app.post("/tables/", status_code=201)
def create_table(table_schema: TableSchema):
    """
    Create a new table in the database.
    """
    metadata = MetaData()
    if inspect(engine).has_table(table_schema.table_name):
        raise HTTPException(status_code=400, detail=f"Table '{table_schema.table_name}' already exists.")

    columns = []
    for i, col in enumerate(table_schema.columns):
        col_type = Text
        if col.type.lower() == 'integer':
            col_type = Integer
        elif col.type.lower() == 'string':
            col_type = String

        is_primary = col.name.lower() == 'id'
        columns.append(Column(col.name, col_type, primary_key=is_primary))

    try:
        table = Table(table_schema.table_name, metadata, *columns)
        metadata.create_all(engine)
        return {"message": f"Table '{table_schema.table_name}' created successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/tables/{table_name}", status_code=200)
def delete_table(table_name: str):
    """
    Delete a table from the database.
    """
    metadata = MetaData()
    if not inspect(engine).has_table(table_name):
        raise HTTPException(status_code=404, detail=f"Table '{table_name}' not found.")

    try:
        table = Table(table_name, metadata, autoload_with=engine)
        table.drop(engine)
        return {"message": f"Table '{table_name}' deleted successfully."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/items/", response_model=ItemSchema)
def create_item(item: ItemCreate, db: Session = Depends(get_db)):
    db_item = Item(name=item.name, description=item.description)
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    return db_item

@app.get("/items/{item_id}", response_model=ItemSchema)
def read_item(item_id: int, db: Session = Depends(get_db)):
    db_item = db.query(Item).filter(Item.id == item_id).first()
    if db_item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return db_item

@app.get("/items/", response_model=List[ItemSchema])
def read_items(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    items = db.query(Item).offset(skip).limit(limit).all()
    return items

@app.put("/items/{item_id}", response_model=ItemSchema)
def update_item(item_id: int, item: ItemCreate, db: Session = Depends(get_db)):
    db_item = db.query(Item).filter(Item.id == item_id).first()
    if db_item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    db_item.name = item.name
    db_item.description = item.description
    db.commit()
    db.refresh(db_item)
    return db_item

@app.delete("/items/{item_id}", response_model=ItemSchema)
def delete_item(item_id: int, db: Session = Depends(get_db)):
    db_item = db.query(Item).filter(Item.id == item_id).first()
    if db_item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(db_item)
    db.commit()
    return db_item

@app.get("/")
async def read_index():
    return FileResponse('static/index.html')