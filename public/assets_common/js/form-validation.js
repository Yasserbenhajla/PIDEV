(function () {
  'use strict';

  var DEFAULT_MESSAGES = {
    required: 'Ce champ est obligatoire.',
    email: 'Email invalide.',
    minLength: 'Minimum {value} caracteres.',
    maxLength: 'Maximum {value} caracteres.',
    numeric: 'Valeur numerique requise.',
    dateFuture: 'La date doit etre dans le futur.',
    datePast: 'La date doit etre dans le passe.',
    timeFormat: 'Heure invalide (HH:mm).',
    selectRequired: 'Veuillez selectionner une option.',
    match: 'Les champs ne correspondent pas.'
  };

  function formatMessage(template, value) {
    return String(template || '').replace('{value}', String(value));
  }

  function parseRuleToken(token) {
    var parts = token.split(':');
    var name = (parts[0] || '').trim();
    var param = parts.length > 1 ? parts.slice(1).join(':').trim() : null;

    if (!name) {
      return null;
    }

    return { name: name, param: param };
  }

  function getExplicitRules(field) {
    var raw = field.getAttribute('data-validate-rules');
    if (!raw) {
      return [];
    }

    return raw
      .split('|')
      .map(function (token) {
        return parseRuleToken(token.trim());
      })
      .filter(Boolean);
  }

  function pushRule(rules, name, param) {
    var exists = rules.some(function (rule) {
      return rule.name === name;
    });

    if (!exists) {
      rules.push({ name: name, param: param || null });
    }
  }

  function getInferredRules(field) {
    var rules = [];
    var type = (field.getAttribute('type') || '').toLowerCase();
    var tag = field.tagName.toLowerCase();

    if (field.hasAttribute('required')) {
      if (tag === 'select') {
        pushRule(rules, 'selectRequired');
      } else {
        pushRule(rules, 'required');
      }
    }

    if (type === 'email') {
      pushRule(rules, 'email');
    }

    if (type === 'number') {
      pushRule(rules, 'numeric');
    }

    if (type === 'time') {
      pushRule(rules, 'timeFormat');
    }

    var minLength = field.getAttribute('minlength');
    if (minLength) {
      pushRule(rules, 'minLength', minLength);
    }

    var maxLength = field.getAttribute('maxlength');
    if (maxLength) {
      pushRule(rules, 'maxLength', maxLength);
    }

    var matchTarget = field.getAttribute('data-validate-match');
    if (matchTarget) {
      pushRule(rules, 'match', matchTarget);
    }

    return rules;
  }

  function getFieldRules(field) {
    var explicit = getExplicitRules(field);
    var inferred = getInferredRules(field);
    var rules = explicit.slice();

    inferred.forEach(function (rule) {
      pushRule(rules, rule.name, rule.param);
    });

    return rules;
  }

  function getComparableDate(value) {
    var date = new Date(value + 'T00:00:00');
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return date;
  }

  function validateRule(rule, value, formData) {
    var normalizedValue = typeof value === 'string' ? value.trim() : value;

    switch (rule.name) {
      case 'required':
        if (normalizedValue === '' || normalizedValue === null || normalizedValue === undefined) {
          return DEFAULT_MESSAGES.required;
        }
        return null;
      case 'selectRequired':
        if (normalizedValue === '' || normalizedValue === null || normalizedValue === undefined) {
          return DEFAULT_MESSAGES.selectRequired;
        }
        return null;
      case 'email':
        if (!normalizedValue) {
          return null;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedValue)) {
          return DEFAULT_MESSAGES.email;
        }
        return null;
      case 'numeric':
        if (!normalizedValue) {
          return null;
        }
        if (!/^[-+]?\d+(?:[.,]\d+)?$/.test(normalizedValue)) {
          return DEFAULT_MESSAGES.numeric;
        }
        return null;
      case 'minLength':
        if (!normalizedValue) {
          return null;
        }
        if (String(normalizedValue).length < Number(rule.param)) {
          return formatMessage(DEFAULT_MESSAGES.minLength, rule.param);
        }
        return null;
      case 'maxLength':
        if (!normalizedValue) {
          return null;
        }
        if (String(normalizedValue).length > Number(rule.param)) {
          return formatMessage(DEFAULT_MESSAGES.maxLength, rule.param);
        }
        return null;
      case 'dateFuture':
        if (!normalizedValue) {
          return null;
        }
        var candidate = getComparableDate(normalizedValue);
        if (!candidate) {
          return DEFAULT_MESSAGES.dateFuture;
        }
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        if (candidate < today) {
          return DEFAULT_MESSAGES.dateFuture;
        }
        return null;
      case 'datePast':
        if (!normalizedValue) {
          return null;
        }
        var pastCandidate = getComparableDate(normalizedValue);
        if (!pastCandidate) {
          return DEFAULT_MESSAGES.datePast;
        }
        var now = new Date();
        now.setHours(0, 0, 0, 0);
        if (pastCandidate > now) {
          return DEFAULT_MESSAGES.datePast;
        }
        return null;
      case 'timeFormat':
        if (!normalizedValue) {
          return null;
        }
        if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(normalizedValue)) {
          return DEFAULT_MESSAGES.timeFormat;
        }
        return null;
      case 'match':
        if (!rule.param) {
          return null;
        }
        if (!normalizedValue) {
          return null;
        }
        var otherValue = formData[rule.param];
        if (otherValue === undefined) {
          var referencedElement = document.querySelector(rule.param);
          if (referencedElement) {
            otherValue = referencedElement.value;
          }
        }
        if (String(otherValue || '') !== String(normalizedValue || '')) {
          return DEFAULT_MESSAGES.match;
        }
        return null;
      default:
        return null;
    }
  }

  function validate(formData, rulesByField) {
    var errors = {};

    Object.keys(rulesByField || {}).forEach(function (fieldName) {
      var value = formData[fieldName];
      var fieldRules = rulesByField[fieldName] || [];

      for (var i = 0; i < fieldRules.length; i += 1) {
        var errorMessage = validateRule(fieldRules[i], value, formData);
        if (errorMessage) {
          errors[fieldName] = errorMessage;
          break;
        }
      }
    });

    return {
      isValid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function createToastContainer() {
    var existing = document.getElementById('wb-toast-container');
    if (existing) {
      return existing;
    }

    var container = document.createElement('div');
    container.id = 'wb-toast-container';
    container.className = 'wb-toast-container';
    document.body.appendChild(container);
    return container;
  }

  function showToast(type, message) {
    var container = createToastContainer();
    var toast = document.createElement('div');
    var variant = type === 'error' ? 'danger' : type;

    toast.className = 'wb-toast wb-toast-' + (variant || 'info');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = '<span class="wb-toast-dot" aria-hidden="true"></span><span>' + message + '</span>';

    container.appendChild(toast);

    window.setTimeout(function () {
      toast.classList.add('is-leaving');
      window.setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 220);
    }, 4200);
  }

  function getFieldFeedback(field) {
    var feedbackId = field.getAttribute('data-wb-error-id');
    var feedback;

    if (feedbackId) {
      feedback = document.getElementById(feedbackId);
      if (feedback) {
        return feedback;
      }
    }

    var parent = field.parentElement;
    if (!parent) {
      return null;
    }

    feedback = parent.querySelector('.wb-field-error');
    if (feedback) {
      return feedback;
    }

    feedback = parent.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.classList.add('wb-field-error');
      feedback.id = feedback.id || (field.id ? field.id + '__error' : 'wb-error-' + Math.random().toString(36).slice(2));
      field.setAttribute('data-wb-error-id', feedback.id);
      return feedback;
    }

    feedback = document.createElement('div');
    feedback.className = 'invalid-feedback d-block wb-field-error';
    feedback.id = field.id ? field.id + '__error' : 'wb-error-' + Math.random().toString(36).slice(2);
    field.setAttribute('data-wb-error-id', feedback.id);

    if (field.nextSibling) {
      parent.insertBefore(feedback, field.nextSibling);
    } else {
      parent.appendChild(feedback);
    }

    return feedback;
  }

  function setFieldState(field, message) {
    var feedback = getFieldFeedback(field);

    if (message) {
      field.classList.add('is-invalid');
      field.classList.remove('is-valid');
      field.setAttribute('aria-invalid', 'true');
      if (feedback) {
        feedback.textContent = message;
        feedback.classList.add('d-block');
        field.setAttribute('aria-describedby', feedback.id);
      }
      return;
    }

    field.classList.remove('is-invalid');
    if (field.value && String(field.value).trim() !== '') {
      field.classList.add('is-valid');
    } else {
      field.classList.remove('is-valid');
    }

    field.setAttribute('aria-invalid', 'false');
    if (feedback) {
      feedback.textContent = '';
      feedback.classList.remove('d-block');
    }
  }

  function buildFormData(form, fields) {
    var data = {};
    fields.forEach(function (field) {
      if (!field.name) {
        return;
      }
      data[field.name] = field.value;
    });
    return data;
  }

  function collectFields(form) {
    return Array.prototype.slice
      .call(form.querySelectorAll('input, select, textarea'))
      .filter(function (field) {
        var type = (field.getAttribute('type') || '').toLowerCase();
        if (!field.name || field.disabled) {
          return false;
        }
        if (field.hasAttribute('data-wb-skip-field-validation') || field.closest('[data-wb-skip-field-validation=\"1\"]')) {
          return false;
        }
        if (['hidden', 'submit', 'button', 'reset'].indexOf(type) !== -1) {
          return false;
        }
        return true;
      });
  }

  function FormValidator(form) {
    this.form = form;
    this.fields = collectFields(form);
    this.touched = {};
    this.submitted = false;
    this.ruleMap = {};

    var self = this;
    this.fields.forEach(function (field) {
      self.ruleMap[field.name] = getFieldRules(field);
      if (field.classList.contains('is-invalid')) {
        self.touched[field.name] = true;
      }
    });
  }

  FormValidator.prototype.validateField = function (field) {
    var rules = this.ruleMap[field.name] || [];
    if (!rules.length) {
      return true;
    }

    var formData = buildFormData(this.form, this.fields);
    var result = validate(formData, (function () {
      var ruleSet = {};
      ruleSet[field.name] = rules;
      return ruleSet;
    }()));

    var message = result.errors[field.name] || '';
    setFieldState(field, message);
    return !message;
  };

  FormValidator.prototype.validateAll = function () {
    var self = this;
    var allValid = true;

    this.fields.forEach(function (field) {
      self.touched[field.name] = true;
      if (!self.validateField(field)) {
        allValid = false;
      }
    });

    return allValid;
  };

  FormValidator.prototype.focusFirstInvalid = function () {
    var firstInvalid = this.form.querySelector('.is-invalid');
    if (firstInvalid && typeof firstInvalid.focus === 'function') {
      firstInvalid.focus();
    }
  };

  FormValidator.prototype.bind = function () {
    var self = this;

    if (!this.fields.length) {
      return;
    }

    this.fields.forEach(function (field) {
      field.addEventListener('blur', function () {
        self.touched[field.name] = true;
        self.validateField(field);
      });

      field.addEventListener('input', function () {
        if (self.submitted || self.touched[field.name]) {
          self.validateField(field);
        }
      });

      field.addEventListener('change', function () {
        if (self.submitted || self.touched[field.name]) {
          self.validateField(field);
        }
      });
    });

    this.form.addEventListener('submit', function (event) {
      self.submitted = true;

      if (!self.validateAll()) {
        event.preventDefault();
        showToast('danger', 'Veuillez corriger les champs en rouge.');
        self.focusFirstInvalid();
      }
    });

    if (this.form.querySelector('.is-invalid')) {
      showToast('danger', 'Veuillez corriger les champs en rouge.');
      this.focusFirstInvalid();
    }
  };

  function registerForm(form) {
    if (!form || form.dataset.wbValidationReady === '1') {
      return null;
    }

    form.setAttribute('novalidate', 'novalidate');
    form.dataset.wbValidationReady = '1';

    var validator = new FormValidator(form);
    validator.bind();
    return validator;
  }

  function init() {
    var forms = document.querySelectorAll('form[data-wb-validate="1"], form[data-wb-validate="true"]');

    if (!forms.length) {
      forms = document.querySelectorAll('form');
    }

    Array.prototype.forEach.call(forms, function (form) {
      if (form.hasAttribute('data-wb-skip-validation')) {
        return;
      }
      registerForm(form);
    });
  }

  window.WBFormValidation = {
    validate: validate,
    registerForm: registerForm,
    messages: DEFAULT_MESSAGES
  };

  window.showToast = showToast;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
