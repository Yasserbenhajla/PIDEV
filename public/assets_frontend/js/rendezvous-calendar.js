(function () {
  'use strict';

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function toDateKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function monthKey(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1);
  }

  function monthBounds(date) {
    var start = new Date(date.getFullYear(), date.getMonth(), 1);
    var end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    return { start: start, end: end };
  }

  function renderInlineFieldError(field, message) {
    if (!field) {
      return;
    }

    field.classList.add('is-invalid');
    field.setAttribute('aria-invalid', 'true');

    var feedback = field.parentElement.querySelector('.invalid-feedback');
    if (!feedback) {
      feedback = document.createElement('div');
      feedback.className = 'invalid-feedback d-block';
      field.parentElement.appendChild(feedback);
    }

    feedback.textContent = message;
    feedback.classList.add('d-block');
  }

  function clearInlineFieldError(field) {
    if (!field) {
      return;
    }

    field.classList.remove('is-invalid');
    field.setAttribute('aria-invalid', 'false');

    var feedback = field.parentElement.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.textContent = '';
      feedback.classList.remove('d-block');
    }
  }

  function initCalendarForm(form) {
    var titleField = form.elements['rendez_vous_demande[titre]'] || form.querySelector('input[name$=\"[titre]\"]');
    var descriptionField = form.elements['rendez_vous_demande[description]'] || form.querySelector('textarea[name$=\"[description]\"]');
    var typeField = form.elements['rendez_vous_demande[typeRendezVous]'] || form.querySelector('select[name$=\"[typeRendezVous]\"]');
    var doctorField = form.elements['rendez_vous_demande[medecin]'] || form.querySelector('select[name$=\"[medecin]\"]');
    var dateField = form.elements['rendez_vous_demande[dateRdv]'] || form.querySelector('input[name$=\"[dateRdv]\"]');
    var timeField = form.elements['rendez_vous_demande[heureRdv]'] || form.querySelector('input[name$=\"[heureRdv]\"]');
    var daysGrid = form.querySelector('[data-cal-days]');
    var monthLabel = form.querySelector('[data-cal-label]');
    var prevBtn = form.querySelector('[data-cal-prev]');
    var nextBtn = form.querySelector('[data-cal-next]');
    var slotTitle = form.querySelector('[data-slot-title]');
    var slotList = form.querySelector('[data-slot-list]');
    var slotError = form.querySelector('[data-slot-error]');
    var submitBtn = form.querySelector('[data-submit-btn]');
    var availabilityTemplate = form.dataset.availabilityUrlTemplate || '/doctors/__doctorId__/availability';

    if (!doctorField || !dateField || !timeField || !daysGrid || !slotList || !submitBtn) {
      return;
    }

    var fieldMap = {
      titre: titleField,
      description: descriptionField,
      typeRendezVous: typeField,
      medecin: doctorField,
      dateRdv: dateField,
      date: dateField,
      heureRdv: timeField,
      heure: timeField
    };

    var cache = new Map();
    var availabilityByDate = {};
    var currentMonth = new Date();
    currentMonth.setDate(1);

    var selectedDate = '';
    var selectedSlot = '';

    function setSlotError(message) {
      if (slotError) {
        slotError.textContent = message || '';
      }
    }

    function updateSubmitState() {
      submitBtn.disabled = !(selectedDate && selectedSlot && doctorField.value);
    }

    function focusFirstInvalidField() {
      var firstInvalid = form.querySelector('.is-invalid');
      if (firstInvalid && typeof firstInvalid.focus === 'function') {
        firstInvalid.focus();
      }
    }

    function setBackendErrors(errors) {
      var hasError = false;
      Object.keys(errors || {}).forEach(function (key) {
        var field = fieldMap[key];
        if (field) {
          renderInlineFieldError(field, errors[key]);
          hasError = true;
        } else if (key === 'patient') {
          setSlotError(errors[key]);
          hasError = true;
        }
      });

      if (hasError) {
        focusFirstInvalidField();
      }
    }

    function availabilityUrl(doctorId, from, to) {
      return availabilityTemplate.replace('__doctorId__', String(doctorId)) + '?from=' + from + '&to=' + to;
    }

    function requestAvailability(doctorId, from, to, useCache) {
      var key = doctorId + '|' + from + '|' + to;
      if (useCache && cache.has(key)) {
        return Promise.resolve(cache.get(key));
      }

      return fetch(availabilityUrl(doctorId, from, to), {
        headers: { Accept: 'application/json' }
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error('Impossible de charger les disponibilites.');
          }
          return response.json();
        })
        .then(function (payload) {
          if (!payload.success || !payload.data || !Array.isArray(payload.data.days)) {
            throw new Error('Reponse disponibilite invalide.');
          }

          cache.set(key, payload);
          return payload;
        });
    }

    function populateAvailability(days) {
      availabilityByDate = {};
      days.forEach(function (day) {
        availabilityByDate[day.date] = day;
      });
    }

    function renderSlots(dateKey) {
      selectedSlot = '';
      timeField.value = '';
      setSlotError('');
      slotList.innerHTML = '';

      var day = availabilityByDate[dateKey];
      slotTitle.textContent = day ? ('Creneaux du ' + dateKey) : 'Aucun creneau';

      if (!day || !day.isAvailable || !day.availableSlots || !day.availableSlots.length) {
        slotList.innerHTML = '<div class="text-muted small">Aucun creneau disponible.</div>';
        updateSubmitState();
        return;
      }

      day.availableSlots.forEach(function (slot, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'rdv-slot-btn';
        button.textContent = slot;
        button.setAttribute('aria-selected', 'false');
        button.dataset.slot = slot;

        button.addEventListener('click', function () {
          Array.prototype.forEach.call(slotList.querySelectorAll('.rdv-slot-btn'), function (item) {
            item.setAttribute('aria-selected', 'false');
          });

          selectedSlot = slot;
          timeField.value = slot;
          button.setAttribute('aria-selected', 'true');
          clearInlineFieldError(timeField);
          updateSubmitState();
        });

        slotList.appendChild(button);

        if (index === 0) {
          window.setTimeout(function () {
            button.focus();
          }, 0);
        }
      });

      updateSubmitState();
    }

    function selectDate(dateKey) {
      selectedDate = dateKey;
      dateField.value = dateKey;
      clearInlineFieldError(dateField);

      Array.prototype.forEach.call(daysGrid.querySelectorAll('.rdv-day'), function (button) {
        button.classList.toggle('is-selected', button.dataset.date === dateKey);
      });

      renderSlots(dateKey);
      updateSubmitState();
    }

    function renderCalendar() {
      var bounds = monthBounds(currentMonth);
      var monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(bounds.start);
      monthLabel.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);

      daysGrid.innerHTML = '';

      var weekday = bounds.start.getDay();
      var offset = weekday === 0 ? 6 : weekday - 1;
      for (var i = 0; i < offset; i += 1) {
        var empty = document.createElement('div');
        daysGrid.appendChild(empty);
      }

      var cursor = new Date(bounds.start);
      while (cursor <= bounds.end) {
        var dateKey = toDateKey(cursor);
        var dayInfo = availabilityByDate[dateKey] || { isAvailable: false, availableSlots: [] };

        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'rdv-day';
        button.dataset.date = dateKey;
        button.textContent = String(cursor.getDate());
        button.disabled = !dayInfo.isAvailable;
        button.setAttribute('aria-disabled', button.disabled ? 'true' : 'false');

        if (dayInfo.isAvailable) {
          var slotCount = Array.isArray(dayInfo.availableSlots) ? dayInfo.availableSlots.length : 0;
          if (slotCount > 0 && slotCount < 8) {
            button.classList.add('is-partial');
          }
          if (slotCount >= 8) {
            button.classList.add('is-full');
          }

          button.addEventListener('click', function (event) {
            selectDate(event.currentTarget.dataset.date);
          });
        }

        if (selectedDate === dateKey) {
          button.classList.add('is-selected');
        }

        daysGrid.appendChild(button);
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    function loadMonth(forceReload) {
      if (!doctorField.value) {
        availabilityByDate = {};
        daysGrid.innerHTML = '';
        slotList.innerHTML = '<div class="text-muted small">Choisissez un medecin pour voir les disponibilites.</div>';
        slotTitle.textContent = 'Selectionnez une date';
        updateSubmitState();
        return;
      }

      var bounds = monthBounds(currentMonth);
      var from = toDateKey(bounds.start);
      var to = toDateKey(bounds.end);

      requestAvailability(doctorField.value, from, to, !forceReload)
        .then(function (payload) {
          populateAvailability(payload.data.days);
          renderCalendar();

          if (selectedDate && availabilityByDate[selectedDate] && availabilityByDate[selectedDate].isAvailable) {
            renderSlots(selectedDate);
          } else {
            selectedDate = '';
            selectedSlot = '';
            dateField.value = '';
            timeField.value = '';
            slotTitle.textContent = 'Selectionnez une date';
            slotList.innerHTML = '';
          }

          updateSubmitState();
        })
        .catch(function (error) {
          daysGrid.innerHTML = '';
          slotList.innerHTML = '<div class="text-danger small">Disponibilites indisponibles.</div>';
          if (window.showToast) {
            window.showToast('danger', error.message || 'Erreur de chargement des disponibilites.');
          }
        });
    }

    function refreshSelectedDay() {
      if (!doctorField.value || !selectedDate) {
        return Promise.resolve();
      }

      return requestAvailability(doctorField.value, selectedDate, selectedDate, false)
        .then(function (payload) {
          if (payload.data.days && payload.data.days.length) {
            var day = payload.data.days[0];
            availabilityByDate[day.date] = day;
            var monthly = monthBounds(currentMonth);
            cache.set(doctorField.value + '|' + toDateKey(monthly.start) + '|' + toDateKey(monthly.end), {
              success: true,
              data: {
                days: Object.keys(availabilityByDate).map(function (date) {
                  return availabilityByDate[date];
                })
              }
            });
          }

          renderCalendar();
          if (selectedDate) {
            renderSlots(selectedDate);
          }
          updateSubmitState();
        });
    }

    prevBtn.addEventListener('click', function () {
      currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
      loadMonth(false);
    });

    nextBtn.addEventListener('click', function () {
      currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
      loadMonth(false);
    });

    doctorField.addEventListener('change', function () {
      selectedDate = '';
      selectedSlot = '';
      dateField.value = '';
      timeField.value = '';
      clearInlineFieldError(doctorField);
      clearInlineFieldError(dateField);
      clearInlineFieldError(timeField);
      loadMonth(false);
    });

    form.addEventListener('submit', function (event) {
      if (event.defaultPrevented) {
        return;
      }

      var hasClientErrors = false;

      if (!doctorField.value || !selectedDate || !selectedSlot) {
        event.preventDefault();

        if (!doctorField.value) {
          renderInlineFieldError(doctorField, 'Veuillez selectionner une option.');
          hasClientErrors = true;
        }

        if (!selectedDate) {
          renderInlineFieldError(dateField, 'Ce champ est obligatoire.');
          setSlotError('Selectionnez une date disponible.');
          hasClientErrors = true;
        }

        if (!selectedSlot) {
          renderInlineFieldError(timeField, 'Ce champ est obligatoire.');
          setSlotError('Selectionnez un creneau disponible.');
          hasClientErrors = true;
        }

        if (hasClientErrors && window.showToast) {
          window.showToast('danger', 'Veuillez corriger les erreurs.');
        }
        if (hasClientErrors) {
          focusFirstInvalidField();
        }
        return;
      }

      event.preventDefault();
      submitBtn.disabled = true;
      setSlotError('');
      clearInlineFieldError(dateField);
      clearInlineFieldError(timeField);

      var formData = new FormData(form);
      fetch(form.action, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData
      })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (payload) {
            return { status: response.status, ok: response.ok, payload: payload };
          });
        })
        .then(function (result) {
          if (result.ok && result.payload && result.payload.success) {
            if (window.showToast) {
              window.showToast('success', result.payload.message || 'Rendez-vous cree avec succes.');
            }

            selectedSlot = '';
            timeField.value = '';
            return refreshSelectedDay();
          }

          if (result.status === 409) {
            if (window.showToast) {
              window.showToast('danger', result.payload.message || 'Creneau indisponible.');
            }

            renderInlineFieldError(timeField, (result.payload.errors && result.payload.errors.heure) || 'Creneau deja reserve');

            if (result.payload.meta && Array.isArray(result.payload.meta.suggestions) && result.payload.meta.suggestions.length) {
              setSlotError('Suggestions: ' + result.payload.meta.suggestions.join(', '));
            }

            return refreshSelectedDay();
          }

          if (result.status === 422) {
            if (window.showToast) {
              window.showToast('danger', 'Veuillez corriger les erreurs');
            }

            var errors = result.payload.errors || {};
            setBackendErrors(errors);

            return Promise.resolve();
          }

          if (result.status === 403) {
            var blockedUntil = result.payload.meta && result.payload.meta.blocked_until ? (' (' + result.payload.meta.blocked_until + ')') : '';
            if (window.showToast) {
              window.showToast('danger', (result.payload.message || 'Compte temporairement restreint') + blockedUntil);
            }
            setBackendErrors(result.payload.errors || {});
            return Promise.resolve();
          }

          if (window.showToast) {
            window.showToast('danger', 'Une erreur est survenue.');
          }
          return Promise.resolve();
        })
        .finally(function () {
          submitBtn.disabled = false;
          updateSubmitState();
        });
    });

    loadMonth(false);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var forms = document.querySelectorAll('form[data-rdv-calendar-form="1"]');
    Array.prototype.forEach.call(forms, initCalendarForm);
  });
}());
