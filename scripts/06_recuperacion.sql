WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK

DECLARE
    columnas NUMBER;
BEGIN
    SELECT COUNT(*) INTO columnas FROM user_tab_columns
    WHERE table_name = 'USUARIOS' AND column_name = 'RECUPERACION_HASH';
    IF columnas = 0 THEN
        EXECUTE IMMEDIATE 'ALTER TABLE usuarios ADD (
            recuperacion_hash VARCHAR2(100 CHAR),
            recuperacion_emitida TIMESTAMP,
            recuperacion_intentos NUMBER(10) DEFAULT 0 NOT NULL)';
    END IF;
END;
/
EXIT
