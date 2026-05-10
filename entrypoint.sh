#!/bin/bash

echo "Running migrations..."
python manage.py migrate --noinput

echo "Creating superuser if it doesn't exist..."
python manage.py shell << END
from django.contrib.auth import get_user_model
User = get_user_model()
if not User.objects.filter(username='admin').exists():
    User.objects.create_superuser('admin', 'admin@motorhead.local', 'admin')
    print('Superuser created: admin / admin')
else:
    print('Superuser already exists')
END

echo "Building documentation..."
mkdocs build --quiet

echo "Starting server..."
exec python manage.py runserver 0.0.0.0:8000
