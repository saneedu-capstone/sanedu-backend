SHELL=shell

up-build:
	docker compose down
	docker compose up -d --build