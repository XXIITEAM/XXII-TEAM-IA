# Observatoire local

Depuis une machine autorisée et deux checkouts distincts et cohérents :

```sh
node engine/inspect.mjs <checkout-main> <checkout-civilization-live> YYYY-MM-DD --dashboard > snapshot.json
```

Ouvrir index.html localement, puis choisir snapshot.json. Ne pas publier cet instantané dans les registres. Pas de serveur, réseau, suivi, données personnelles détaillées ou mutation. Compteurs d'entrées, éventuellement historiques ; aucune activité certifiée. Ce n'est pas une vue temps réel. Examiner toute anomalie sans correction automatique. La confidentialité reste dépendante des accès au dépôt et de la diffusion du fichier.
