import CONSTANTS from "../constants.js";

// ================================
// Logger utility
// ================================
/**
 * Namespaced console logger writing messages prefixed with the module id.
 */
export default class Logger {
  /**
   * Read whether debug logging is enabled for the module.
   * @returns {boolean} True when the debug setting or the dev-mode flag is active
   */
  static get DEBUG() {
    return (
      game.settings.get(CONSTANTS.MODULE_ID, "debug") ||
      game.modules.get("_dev-mode")?.api?.getPackageDebugValue(CONSTANTS.MODULE_ID, "boolean")
    );
  }
  // export let debugEnabled = 0;
  // 0 = none, warnings = 1, debug = 2, all = 3

  /**
   * Log a debug message when debug logging is enabled.
   * @param {string} msg - the message to log
   * @param {...*} args - additional values logged with the message
   * @returns {string} The original message
   */
  static debug(msg, ...args) {
    try {
      if (
        game.settings.get(CONSTANTS.MODULE_ID, "debug") ||
        game.modules.get("_dev-mode")?.api?.getPackageDebugValue(CONSTANTS.MODULE_ID, "boolean")
      ) {
        console.log(`DEBUG | ${CONSTANTS.MODULE_ID} | ${msg}`, ...args);
      }
    } catch (e) {
      console.error(e.message);
    }
    return msg;
  }

  /**
   * Log one or more objects without a message.
   * @param {...*} args - the values to log
   * @returns {string} The logged message
   */
  static logObject(...args) {
    return this.log("", args);
  }

  /**
   * Log an informational message on the console.
   * @param {string} message - the message to log
   * @param {...*} args - additional values logged with the message
   * @returns {string} The prefixed message
   */
  static log(message, ...args) {
    try {
      message = `${CONSTANTS.MODULE_ID} | ${message}`;
      console.log(message.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return message;
  }

  /**
   * Show a user notification and log the same message.
   * @param {string} message - the message to notify
   * @param {...*} args - additional values logged with the message
   * @returns {string} The prefixed message
   */
  static notify(message, ...args) {
    try {
      message = `${CONSTANTS.MODULE_ID} | ${message}`;
      ui.notifications?.notify(message);
      console.log(message.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return message;
  }

  /**
   * Log an informational message, optionally showing a user notification.
   * @param {string} info - the message to log
   * @param {boolean} [notify=false] - whether a user notification is shown
   * @param {...*} args - additional values logged with the message
   * @returns {string} The prefixed message
   */
  static info(info, notify = false, ...args) {
    try {
      info = `${CONSTANTS.MODULE_ID} | ${info}`;
      if (notify) {
        ui.notifications?.info(info);
      }
      console.log(info.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return info;
  }

  /**
   * Log a warning, optionally showing a user notification.
   * @param {string} warning - the warning to log
   * @param {boolean} [notify=false] - whether a user notification is shown
   * @param {...*} args - additional values logged with the message
   * @returns {string} The prefixed warning
   */
  static warn(warning, notify = false, ...args) {
    try {
      warning = `${CONSTANTS.MODULE_ID} | ${warning}`;
      if (notify) {
        ui.notifications?.warn(warning);
      }
      console.warn(warning.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return warning;
  }

  /**
   * Log one or more objects as an error without a message.
   * @param {...*} args - the values to log
   * @returns {Error} The created error
   */
  static errorObject(...args) {
    return this.error("", false, args);
  }

  /**
   * Log an error, optionally showing a user notification.
   * @param {string} error - the error message to log
   * @param {boolean} [notify=true] - whether a user notification is shown
   * @param {...*} args - additional values logged with the message
   * @returns {Error} The created error
   */
  static error(error, notify = true, ...args) {
    try {
      error = `${CONSTANTS.MODULE_ID} | ${error}`;
      if (notify) {
        ui.notifications?.error(error);
      }
      console.error(error.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return new Error(error.replace("<br>", "\n"));
  }

  /**
   * Log a warning prefixed with the current timestamp.
   * @param {string} message - the message to log
   * @returns {void} Nothing
   */
  static timelog(message) {
    this.warn(Date.now(), message);
  }

  /**
   * Localize a translation key and trim the result.
   * @param {string} key - the translation key
   * @returns {string} The localized text
   */
  static i18n = (key) => {
    return game.i18n.localize(key)?.trim();
  };

  /**
   * Format a translation key with data and trim the result.
   * @param {string} key - the translation key
   * @param {object} [data={}] - the values interpolated in the translation
   * @returns {string} The formatted text
   */
  static i18nFormat = (key, data = {}) => {
    return game.i18n.format(key, data)?.trim();
  };

  // setDebugLevel = (debugText): void => {
  //   debugEnabled = { none: 0, warn: 1, debug: 2, all: 3 }[debugText] || 0;
  //   // 0 = none, warnings = 1, debug = 2, all = 3
  //   if (debugEnabled >= 3) CONFIG.debug.hooks = true;
  // };

  /**
   * Build the markup of a warning dialog body.
   * @param {string} message - the warning text shown in the dialog
   * @param {string} [icon="fas fa-exclamation-triangle"] - the icon class shown above the message
   * @returns {string} The dialog markup
   */
  static dialogWarning(message, icon = "fas fa-exclamation-triangle") {
    return `<p class="${CONSTANTS.MODULE_ID}-dialog">
        <i style="font-size:3rem;" class="${icon}"></i><br><br>
        <strong style="font-size:1.2rem;">${CONSTANTS.MODULE_ID}</strong>
        <br><br>${message}
    </p>`;
  }
}
