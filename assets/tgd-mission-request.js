(function () {
  'use strict';

  const draftKey = 'tgd:mission-starter';
  const starter = document.getElementById('mission-starter');
  const mission = document.getElementById('form-mission');

  function updateMissionDetails(form, prestation, energie) {
    const delivery = prestation === 'Livraison' || prestation === 'Livraison + restitution';
    const electric = energie === 'Électrique';
    const sections = {
      electric: electric || energie === 'Hybride rechargeable',
      return: prestation === 'Restitution' || prestation === 'Livraison + restitution',
      'return-leg': prestation === 'Livraison + restitution',
      flatbed: prestation === 'Plateau',
      driver: prestation === 'Chauffeur avec le véhicule du client'
    };

    for (const note of form.querySelectorAll('[data-mission-note]')) {
      note.hidden = note.dataset.missionNote === 'delivery' ? !delivery : !(delivery && electric);
    }
    for (const section of form.querySelectorAll('[data-mission-section]')) {
      section.hidden = !sections[section.dataset.missionSection];
      section.disabled = section.hidden;
    }
  }

  if (starter) {
    const updateStarter = () => updateMissionDetails(
      starter,
      document.getElementById('sim_prestation').value,
      document.getElementById('sim_energie').value
    );

    starter.addEventListener('change', updateStarter);
    window.addEventListener('pageshow', updateStarter);
    updateStarter();

    starter.addEventListener('submit', (event) => {
      event.preventDefault();
      const draft = {};
      for (const field of starter.querySelectorAll('[data-mission-field]')) {
        draft[field.dataset.missionField] = field.value.trim();
      }

      try {
        sessionStorage.setItem(draftKey, JSON.stringify(draft));
      } catch {
        const status = document.getElementById('mission-starter-status');
        status.textContent = 'Le préremplissage est indisponible. Vous pouvez saisir vos renseignements dans le formulaire détaillé.';
        status.hidden = false;
        document.getElementById('mission-starter-fallback').hidden = false;
        return;
      }

      window.location.assign(starter.action);
    });
  }

  if (!mission) return;

  if (new URLSearchParams(window.location.search).get('depuis') === 'accueil') {
    let draft;
    try {
      const saved = sessionStorage.getItem(draftKey);
      sessionStorage.removeItem(draftKey);
      if (saved) draft = JSON.parse(saved);
    } catch {
      // The form stays available for manual entry if browser storage is unavailable.
    }

    if (draft) {
      let filled = false;
      for (const field of mission.querySelectorAll('[data-mission-prefill]')) {
        const value = draft[field.name];
        if (typeof value !== 'string' || value === '') continue;
        if (field.tagName === 'SELECT' && !Array.from(field.options).some((option) => option.value === value)) continue;

        field.value = value;
        filled = filled || Boolean(field.value);
      }
      document.getElementById('mission-prefill').hidden = !filled;
    }
  }

  const updateMission = () => updateMissionDetails(
    mission,
    mission.elements.type_prestation.value,
    mission.elements.energie.value
  );
  mission.addEventListener('change', updateMission);
  window.addEventListener('pageshow', updateMission);
  updateMission();

  const status = mission.querySelector('.status');
  const submitButton = mission.querySelector('button[type="submit"]');
  mission.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;

    submitButton.disabled = true;
    status.textContent = 'Envoi en cours…';
    try {
      const response = await fetch(mission.action, {
        method: 'POST',
        body: new FormData(mission),
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('Envoi refusé');

      mission.reset();
      updateMission();
      document.getElementById('mission-prefill').hidden = true;
      status.textContent = 'Merci, votre mission a bien été transmise.';
      document.dispatchEvent(new CustomEvent('tgd:form-success', { detail: { formId: mission.id } }));
    } catch {
      status.textContent = 'La demande n’a pas pu être envoyée. Réessayez ou appelez le 07 63 69 52 57.';
    } finally {
      submitButton.disabled = false;
    }
  });
})();
