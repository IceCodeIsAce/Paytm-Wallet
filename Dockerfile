FROM mongo:8.0
CMD ["mongod", "--replSet", "rs", "--bind_ip_all"]
HEALTHCHECK --interval=3s --timeout=10s --start-period=20s CMD mongosh --quiet --eval "try { if (!db.hello().setName) rs.initiate({_id:'rs',members:[{_id:0,host:'localhost:27017'}]}); quit(db.hello().isWritablePrimary ? 0 : 1) } catch (e) { quit(1) }"
