-- Migración de Base de Datos para integración de Wireframes (Fase 7 - Paso 1)
-- Tablas afectadas: profile, token, memory, journey

-- 1. Ajustes en `profile`: permitir couidfk NULL y agregar last_name, gender y user_id
ALTER TABLE `profile`
  MODIFY COLUMN `couidfk` INT NULL,
  ADD COLUMN IF NOT EXISTS `last_name` VARCHAR(50) NULL AFTER `nickname`,
  ADD COLUMN IF NOT EXISTS `gender` ENUM('Masculino', 'Femenino') NULL AFTER `birthdate`,
  ADD COLUMN IF NOT EXISTS `user_id` CHAR(36) NULL AFTER `avatar`,
  ADD INDEX IF NOT EXISTS `idx_profile_user_id` (`user_id`);

-- 2. Ajustes en `token`: permitir couidfk NULL y agregar proidfk hacia `profile`
ALTER TABLE `token`
  MODIFY COLUMN `couidfk` INT NULL,
  ADD COLUMN IF NOT EXISTS `proidfk` INT NULL AFTER `couidfk`,
  ADD INDEX IF NOT EXISTS `fk_token_profile1_idx` (`proidfk`);

ALTER TABLE `token`
  ADD CONSTRAINT `fk_token_profile1`
    FOREIGN KEY (`proidfk`)
    REFERENCES `profile` (`proid`)
    ON DELETE CASCADE
    ON UPDATE CASCADE;

-- 3. Ajustes en `memory`: agregar `title`
ALTER TABLE `memory`
  ADD COLUMN IF NOT EXISTS `title` VARCHAR(100) NOT NULL DEFAULT '' AFTER `memid`;

-- 4. Ajustes en `journey`: agregar `note` e `image` (UUID de directus_files)
ALTER TABLE `journey`
  ADD COLUMN IF NOT EXISTS `note` TEXT NULL AFTER `planned_day`,
  ADD COLUMN IF NOT EXISTS `image` CHAR(36) NULL AFTER `note`;
